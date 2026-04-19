import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Session, SessionDocument } from '../sessions/schemas/session.schema';
import { Feedback, FeedbackDocument } from '../feedback/schemas/feedback.schema';

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectModel(Session.name)
    private sessionModel: Model<SessionDocument>,
    @InjectModel(Feedback.name)
    private feedbackModel: Model<FeedbackDocument>,
  ) {}

  // ─── Per-Agent Stats ───────────────────────────────────────────────────────
  async getAgentStats(agentId: string) {
    const agentOid = new Types.ObjectId(agentId);

    const [sessionStats, feedbackStats] = await Promise.all([
      this.sessionModel.aggregate([
        { $match: { agentId: agentOid, status: 'completed' } },
        {
          $group: {
            _id: null,
            totalSessions: { $sum: 1 },
            avgDuration: { $avg: '$durationSeconds' },
            avgScore: { $avg: '$score' },
          },
        },
      ]),

      this.feedbackModel.aggregate([
        { $match: { agentId: agentOid } },
        {
          $group: {
            _id: null,
            passRate: { $avg: { $cond: ['$passed', 1, 0] } },
            avgScore: { $avg: '$overallScore' },
          },
        },
      ]),
    ]);

    // Score over time (last 20 sessions)
    const scoreHistory = await this.feedbackModel
      .find({ agentId: agentOid })
      .sort({ createdAt: 1 })
      .limit(20)
      .select('overallScore createdAt scenarioId')
      .populate('scenarioId', 'name')
      .exec();

    // Weak areas aggregation
    const weakAreas = await this.feedbackModel.aggregate([
      { $match: { agentId: agentOid } },
      { $unwind: '$weakAreas' },
      { $group: { _id: '$weakAreas', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
    ]);

    return {
      totalSessions: sessionStats[0]?.totalSessions ?? 0,
      avgDuration: Math.round(sessionStats[0]?.avgDuration ?? 0),
      avgScore: Math.round(feedbackStats[0]?.avgScore ?? 0),
      passRate: Math.round((feedbackStats[0]?.passRate ?? 0) * 100),
      scoreHistory,
      weakAreas,
    };
  }

  // ─── Per-Scenario Stats ────────────────────────────────────────────────────
  async getScenarioStats(scenarioId: string) {
    const scenarioOid = new Types.ObjectId(scenarioId);

    const [sessionStats, criteriaStats] = await Promise.all([
      this.sessionModel.aggregate([
        { $match: { scenarioId: scenarioOid, status: 'completed' } },
        {
          $group: {
            _id: null,
            totalAttempts: { $sum: 1 },
            avgScore: { $avg: '$score' },
            avgDuration: { $avg: '$durationSeconds' },
          },
        },
      ]),

      // Average score per evaluation criterion
      this.feedbackModel.aggregate([
        { $match: { scenarioId: scenarioOid } },
        { $unwind: '$criteriaScores' },
        {
          $group: {
            _id: '$criteriaScores.key',
            label: { $first: '$criteriaScores.label' },
            avgScore: { $avg: '$criteriaScores.score' },
            count: { $sum: 1 },
          },
        },
        { $sort: { avgScore: 1 } }, // worst first
      ]),
    ]);

    const passRate = await this.feedbackModel.aggregate([
      { $match: { scenarioId: scenarioOid } },
      { $group: { _id: null, passRate: { $avg: { $cond: ['$passed', 1, 0] } } } },
    ]);

    return {
      totalAttempts: sessionStats[0]?.totalAttempts ?? 0,
      avgScore: Math.round(sessionStats[0]?.avgScore ?? 0),
      avgDuration: Math.round(sessionStats[0]?.avgDuration ?? 0),
      passRate: Math.round((passRate[0]?.passRate ?? 0) * 100),
      criteriaBreakdown: criteriaStats,
    };
  }

  // ─── Class-Level Dashboard ─────────────────────────────────────────────────
  async getClassStats(classId: string) {
    // Get all sessions for agents in this class
    const sessions = await this.sessionModel.aggregate([
      {
        $lookup: {
          from: 'users',
          localField: 'agentId',
          foreignField: '_id',
          as: 'agent',
        },
      },
      { $unwind: '$agent' },
      { $match: { 'agent.classId': classId, status: 'completed' } },
      {
        $group: {
          _id: '$agentId',
          agentName: { $first: '$agent.name' },
          totalSessions: { $sum: 1 },
          avgScore: { $avg: '$score' },
          lastActivity: { $max: '$createdAt' },
        },
      },
      { $sort: { avgScore: -1 } },
    ]);

    // Most common weak areas across the class
    const classWeakAreas = await this.feedbackModel.aggregate([
      {
        $lookup: {
          from: 'users',
          localField: 'agentId',
          foreignField: '_id',
          as: 'agent',
        },
      },
      { $unwind: '$agent' },
      { $match: { 'agent.classId': classId } },
      { $unwind: '$weakAreas' },
      { $group: { _id: '$weakAreas', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
      {
        $project: {
          area: '$_id',
          count: 1,
          _id: 0,
        },
      },
    ]);

    const totalAgents = sessions.length;
    const classAvgScore =
      totalAgents > 0
        ? Math.round(sessions.reduce((s, a) => s + (a.avgScore ?? 0), 0) / totalAgents)
        : 0;

    return {
      classId,
      totalAgents,
      classAvgScore,
      agents: sessions,
      topWeakAreas: classWeakAreas,
    };
  }

  // ─── Overview Dashboard (admin) ────────────────────────────────────────────
  async getOverview() {
    const [totalSessions, totalFeedback, avgScore, recentActivity] = await Promise.all([
      this.sessionModel.countDocuments({ status: 'completed' }),
      this.feedbackModel.countDocuments(),
      this.feedbackModel.aggregate([
        { $group: { _id: null, avg: { $avg: '$overallScore' } } },
      ]),
      this.sessionModel
        .find({ status: 'completed' })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate('agentId', 'name classId')
        .populate('scenarioId', 'name')
        .select('score durationSeconds createdAt')
        .exec(),
    ]);

    return {
      totalCompletedSessions: totalSessions,
      totalFeedbackGenerated: totalFeedback,
      overallAvgScore: Math.round(avgScore[0]?.avg ?? 0),
      recentActivity,
    };
  }
}
