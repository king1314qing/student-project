import * as Joi from 'joi';

export interface AppConfig {
  nodeEnv: string;
  port: number;
  host: string;
  corsOrigin: string[];
  jwtAccessSecret: string;
  jwtRefreshSecret: string;
  jwtAccessExpiresIn: string;
  jwtRefreshExpiresIn: string;
  auditManagerEmail: string;
  obsidianVaultPath: string;
}

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().port().default(3000),
  HOST: Joi.string().default('0.0.0.0'),
  CORS_ORIGIN: Joi.string().default('http://localhost:3000'),
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  JWT_ACCESS_EXPIRES_IN: Joi.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),
  DATABASE_URL: Joi.string().uri({ scheme: ['postgresql', 'postgres'] }).required(),
  POSTGRES_USER: Joi.string().optional(),
  POSTGRES_PASSWORD: Joi.string().optional(),
  POSTGRES_DB: Joi.string().optional(),
  POSTGRES_PORT: Joi.number().port().optional(),
  SEED_ADMIN_EMAIL: Joi.string().email().optional(),
  SEED_ADMIN_PASSWORD: Joi.string().min(6).optional(),
  SEED_ADMIN_USERNAME: Joi.string().max(80).optional(),
  AUDIT_MANAGER_EMAIL: Joi.string().email().default('301061948@qq.com'),
  OBSIDIAN_VAULT_PATH: Joi.string().trim().allow('').optional(),
});

export function createAppConfig(env: Record<string, string | undefined>): AppConfig {
  return {
    nodeEnv: env.NODE_ENV ?? 'development',
    port: Number(env.PORT ?? 3000),
    host: env.HOST ?? '0.0.0.0',
    corsOrigin: (env.CORS_ORIGIN ?? 'http://localhost:3000')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    jwtAccessSecret: env.JWT_ACCESS_SECRET as string,
    jwtRefreshSecret: env.JWT_REFRESH_SECRET as string,
    jwtAccessExpiresIn: env.JWT_ACCESS_EXPIRES_IN ?? '15m',
    jwtRefreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN ?? '7d',
    auditManagerEmail: env.AUDIT_MANAGER_EMAIL ?? '301061948@qq.com',
    obsidianVaultPath: env.OBSIDIAN_VAULT_PATH?.trim() ?? '',
  };
}
