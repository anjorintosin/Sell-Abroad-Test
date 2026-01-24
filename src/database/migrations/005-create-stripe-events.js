'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tableExists = await queryInterface.sequelize.query(
      `SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'stripe_events'
      );`
    );

    if (tableExists[0][0].exists) {
      console.log('Table stripe_events already exists, skipping creation');
      return;
    }

    await queryInterface.createTable('stripe_events', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      stripe_event_id: {
        type: Sequelize.STRING(255),
        allowNull: false,
        unique: true,
      },
      event_type: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },
      processed: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      processed_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      event_data: {
        type: Sequelize.JSONB,
        allowNull: false,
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
      await queryInterface.addIndex('stripe_events', ['stripe_event_id'], {
        unique: true,
        name: 'stripe_events_stripe_event_id_unique',
      });
    } catch (error) {
      const errorMessage = error?.message || String(error);
      if (errorMessage.includes('already exists') || errorMessage.includes('duplicate')) {
        console.log('Index stripe_events_stripe_event_id_unique already exists, skipping');
      } else {
        throw error;
      }
    }

    try {
      await queryInterface.addIndex('stripe_events', ['event_type'], {
        name: 'stripe_events_event_type_idx',
      });
    } catch (error) {
      const errorMessage = error?.message || String(error);
      if (errorMessage.includes('already exists') || errorMessage.includes('duplicate')) {
        console.log('Index stripe_events_event_type_idx already exists, skipping');
      } else {
        throw error;
      }
    }

    try {
      await queryInterface.addIndex('stripe_events', ['processed'], {
        name: 'stripe_events_processed_idx',
      });
    } catch (error) {
      const errorMessage = error?.message || String(error);
      if (errorMessage.includes('already exists') || errorMessage.includes('duplicate')) {
        console.log('Index stripe_events_processed_idx already exists, skipping');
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
        AND table_name = 'stripe_events'
      );`
    );

    if (!tableExists[0][0].exists) {
      console.log('Table stripe_events does not exist, skipping deletion');
      return;
    }

    await queryInterface.dropTable('stripe_events');
  },
};
