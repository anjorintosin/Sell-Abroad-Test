'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tableExists = await queryInterface.sequelize.query(
      `SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'subscription_plans'
      );`
    );

    if (tableExists[0][0].exists) {
      console.log('Table subscription_plans already exists, skipping creation');
      return;
    }

    await queryInterface.createTable('subscription_plans', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      stripe_price_id: {
        type: Sequelize.STRING(255),
        allowNull: false,
        unique: true,
      },
      stripe_product_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      name: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      amount: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
      },
      currency: {
        type: Sequelize.STRING(3),
        allowNull: false,
        defaultValue: 'usd',
      },
      interval: {
        type: Sequelize.ENUM('month', 'year', 'week', 'day'),
        allowNull: false,
        defaultValue: 'month',
      },
      interval_count: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 1,
      },
      is_active: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    try {
      await queryInterface.addIndex('subscription_plans', ['stripe_price_id'], {
        unique: true,
        name: 'subscription_plans_stripe_price_id_unique',
      });
    } catch (error) {
      const errorMessage = error?.message || String(error);
      if (errorMessage.includes('already exists') || errorMessage.includes('duplicate')) {
        console.log('Index subscription_plans_stripe_price_id_unique already exists, skipping');
      } else {
        throw error;
      }
    }

    try {
      await queryInterface.addIndex('subscription_plans', ['is_active'], {
        name: 'subscription_plans_is_active_idx',
      });
    } catch (error) {
      const errorMessage = error?.message || String(error);
      if (errorMessage.includes('already exists') || errorMessage.includes('duplicate')) {
        console.log('Index subscription_plans_is_active_idx already exists, skipping');
      } else {
        throw error;
      }
    }
  },

  async down(queryInterface) {
    const tableExists = await queryInterface.sequelize.query(
      `SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'subscription_plans'
      );`
    );

    if (!tableExists[0][0].exists) {
      console.log('Table subscription_plans does not exist, skipping deletion');
      return;
    }

    await queryInterface.dropTable('subscription_plans');
  },
};
