'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tableExists = await queryInterface.sequelize.query(
      `SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'merchants'
      );`
    );

    if (tableExists[0][0].exists) {
      console.log('Table merchants already exists, skipping creation');
      return;
    }

    await queryInterface.createTable('merchants', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      email: {
        type: Sequelize.STRING(255),
        allowNull: false,
        unique: true,
      },
      password_hash: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      name: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      stripe_customer_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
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
      await queryInterface.addIndex('merchants', ['email'], {
        unique: true,
        name: 'merchants_email_unique',
      });
    } catch (error) {
      const errorMessage = error?.message || String(error);
      if (errorMessage.includes('already exists') || errorMessage.includes('duplicate')) {
        console.log('Index merchants_email_unique already exists, skipping');
      } else {
        throw error;
      }
    }

    try {
      await queryInterface.addIndex('merchants', ['stripe_customer_id'], {
        unique: true,
        name: 'merchants_stripe_customer_id_unique',
      });
    } catch (error) {
      const errorMessage = error?.message || String(error);
      if (errorMessage.includes('already exists') || errorMessage.includes('duplicate')) {
        console.log('Index merchants_stripe_customer_id_unique already exists, skipping');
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
        AND table_name = 'merchants'
      );`
    );

    if (!tableExists[0][0].exists) {
      console.log('Table merchants does not exist, skipping deletion');
      return;
    }

    await queryInterface.dropTable('merchants');
  },
};
