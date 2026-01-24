'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tableExists = await queryInterface.sequelize.query(
      `SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'subscriptions'
      );`
    );

    if (tableExists[0][0].exists) {
      console.log('Table subscriptions already exists, skipping creation');
      return;
    }

    await queryInterface.createTable('subscriptions', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      merchant_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'merchants',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      stripe_subscription_id: {
        type: Sequelize.STRING(255),
        allowNull: false,
        unique: true,
      },
      stripe_customer_id: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      status: {
        type: Sequelize.ENUM('active', 'past_due', 'canceled', 'unpaid', 'trialing', 'incomplete'),
        allowNull: false,
        defaultValue: 'incomplete',
      },
      current_period_start: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      current_period_end: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      cancel_at_period_end: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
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
      await queryInterface.addIndex('subscriptions', ['merchant_id'], {
        name: 'subscriptions_merchant_id_idx',
      });
    } catch (error) {
      const errorMessage = error?.message || String(error);
      if (errorMessage.includes('already exists') || errorMessage.includes('duplicate')) {
        console.log('Index subscriptions_merchant_id_idx already exists, skipping');
      } else {
        throw error;
      }
    }

    try {
      await queryInterface.addIndex('subscriptions', ['stripe_subscription_id'], {
        unique: true,
        name: 'subscriptions_stripe_subscription_id_unique',
      });
    } catch (error) {
      const errorMessage = error?.message || String(error);
      if (errorMessage.includes('already exists') || errorMessage.includes('duplicate')) {
        console.log('Index subscriptions_stripe_subscription_id_unique already exists, skipping');
      } else {
        throw error;
      }
    }

    try {
      await queryInterface.addIndex('subscriptions', ['status'], {
        name: 'subscriptions_status_idx',
      });
    } catch (error) {
      const errorMessage = error?.message || String(error);
      if (errorMessage.includes('already exists') || errorMessage.includes('duplicate')) {
        console.log('Index subscriptions_status_idx already exists, skipping');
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
        AND table_name = 'subscriptions'
      );`
    );

    if (!tableExists[0][0].exists) {
      console.log('Table subscriptions does not exist, skipping deletion');
      return;
    }

    await queryInterface.dropTable('subscriptions');
  },
};
