import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { AnalyticsService } from './analytics.service';

@ApiTags('analytics')
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('overview')
  @ApiOperation({ summary: 'סקירה כללית - כל המערכת' })
  getOverview() {
    return this.analyticsService.getOverview();
  }

  @Get('agent/:agentId')
  @ApiOperation({ summary: 'סטטיסטיקות נציג מסוים - ציונים, שיפור לאורך זמן, אזורים חלשים' })
  getAgentStats(@Param('agentId') agentId: string) {
    return this.analyticsService.getAgentStats(agentId);
  }

  @Get('scenario/:scenarioId')
  @ApiOperation({ summary: 'סטטיסטיקות תסריט - כמה ניסיונות, ציון ממוצע, קריטריונים בעייתיים' })
  getScenarioStats(@Param('scenarioId') scenarioId: string) {
    return this.analyticsService.getScenarioStats(scenarioId);
  }

  @Get('class/:classId')
  @ApiOperation({ summary: 'דשבורד מחזור - כל הנציגים, הנקודות החלשות של הכיתה' })
  getClassStats(@Param('classId') classId: string) {
    return this.analyticsService.getClassStats(classId);
  }
}
