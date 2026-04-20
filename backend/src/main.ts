import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  // CORS for frontend
  app.enableCors({
    origin: [
      'http://localhost:5173',
      'http://localhost:5174',
      'http://localhost:3001',
      'https://ai-simulation-fr-ba.onrender.com',
    ],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    credentials: true,
  });

  // API prefix
  app.setGlobalPrefix('api/v1');

  // Swagger docs
  const config = new DocumentBuilder()
    .setTitle('Sales Simulator API')
    .setDescription('ביטוח ישיר - סימולטור מכירה לנציגים')
    .setVersion('1.0')
    .addTag('scenarios', 'ניהול תסריטים')
    .addTag('users', 'ניהול משתמשים')
    .addTag('sessions', 'סשנים של סימולציות')
    .addTag('feedback', 'משוב אוטומטי')
    .addTag('recordings', 'הקלטות')
    .addTag('analytics', 'אנליטיקס ודשבורד')
    .addTag('ai', 'AI - מודלים ופרומפטים')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document);

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`🚀 Server running on http://localhost:${port}`);
  console.log(`📖 Swagger docs: http://localhost:${port}/docs`);
}
bootstrap();
