import { Sequelize } from 'sequelize';
import env from './env';
import logger from '@shared/utils/logger';

const SAFE_DB_NAME_REGEX = /^[a-zA-Z0-9_]+$/;

function sanitizeDbName(name: string): string {
  if (!name || !SAFE_DB_NAME_REGEX.test(name)) {
    logger.warn('Database name contains invalid characters (use only alphanumeric and underscore). Using default.');
    return 'sellabroad_test';
  }
  return name;
}

const effectiveDbName = sanitizeDbName(env.db.name);

const sequelize = new Sequelize({
  host: env.db.host,
  port: env.db.port,
  database: effectiveDbName,
  username: env.db.user,
  password: env.db.password,
  dialect: 'postgres',
  logging: env.node_env === 'development' ? (msg) => logger.debug(msg) : false,
  pool: {
    max: 10,
    min: 2,
    acquire: 30000,
    idle: 10000,
  },
  define: {
    timestamps: true,
    underscored: true,
    freezeTableName: true,
  },
});

export const initializeDatabase = async (): Promise<void> => {
  const defaultSequelize = new Sequelize({
    host: env.db.host,
    port: env.db.port,
    database: 'postgres',
    username: env.db.user,
    password: env.db.password,
    dialect: 'postgres',
    logging: false,
  });

  try {
    await defaultSequelize.authenticate();

    const [results] = await defaultSequelize.query(
      `SELECT 1 FROM pg_database WHERE datname = :dbName`,
      { replacements: { dbName: effectiveDbName } }
    ) as [Array<{ [key: string]: unknown }>, unknown];

    if (results.length === 0) {
      try {
        await defaultSequelize.query(`CREATE DATABASE ${effectiveDbName}`);
        logger.info(`Database '${effectiveDbName}' created successfully`);
      } catch (createError: any) {
        if (createError.message?.includes('permission denied')) {
          logger.warn(`Permission denied to create database '${effectiveDbName}'. Assuming it already exists or will be created by database admin.`);
        } else {
          throw createError;
        }
      }
    } else {
      logger.info(`Database '${effectiveDbName}' already exists`);
    }

    await defaultSequelize.close();
  } catch (error: any) {
    if (error.message?.includes('permission denied') || error.message?.includes('authentication failed')) {
      logger.warn('Could not initialize database (permission or auth issue). Will attempt to connect to target database directly.');
      try {
        await defaultSequelize.close();
      } catch {
        // Ignore close errors
      }
      return;
    }
    logger.error('Error initializing database:', error);
    try {
      await defaultSequelize.close();
    } catch {
      // Ignore close errors
    }
    logger.warn('Continuing despite database initialization error. Will attempt connection to target database.');
  }
};

export const connectDatabase = async (): Promise<void> => {
  try {
    await initializeDatabase();
    await sequelize.authenticate();
    logger.info('Database connected successfully');
  } catch (error: any) {
    logger.error('Unable to connect to database:', error);
    throw error;
  }
};

export default sequelize;
