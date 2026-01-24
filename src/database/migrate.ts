import { readdirSync } from 'fs';
import { join } from 'path';
import sequelize from '@config/database';
import logger from '@shared/utils/logger';
import { Sequelize } from 'sequelize';

async function runMigrations() {
  try {
    await sequelize.authenticate();
    logger.info('Database connection established');

    const migrationsDir = join(__dirname, 'migrations');
    const migrationFiles = readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.js'))
      .sort();

    logger.info(`Found ${migrationFiles.length} migration files`);

    for (const file of migrationFiles) {
      const migration = require(join(migrationsDir, file));
      
      try {
        logger.info(`Running migration: ${file}`);
        await migration.up(sequelize.getQueryInterface(), Sequelize);
        logger.info(`Migration ${file} completed successfully`);
      } catch (error: any) {
        if (error.message?.includes('already exists') || 
            error.message?.includes('duplicate') ||
            error.message?.includes('does not exist') ||
            error.message?.includes('skipping')) {
          logger.warn(`Migration ${file} skipped: ${error.message}`);
        } else {
          logger.error(`Migration ${file} failed:`, error);
          throw error;
        }
      }
    }

    logger.info('All migrations completed successfully');
    await sequelize.close();
    process.exit(0);
  } catch (error) {
    logger.error('Migration failed:', error);
    await sequelize.close().catch(() => {});
    process.exit(1);
  }
}

runMigrations();
