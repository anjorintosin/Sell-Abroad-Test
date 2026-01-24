'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tableExists = await queryInterface.sequelize.query(
      `SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'orders'
      );`
    );

    if (tableExists[0][0].exists) {
      console.log('Table orders already exists, skipping creation');
      return;
    }

    await queryInterface.createTable('orders', {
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
      amount: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
      },
      currency: {
        type: Sequelize.STRING(3),
        allowNull: false,
        defaultValue: 'usd',
      },
      status: {
        type: Sequelize.ENUM('pending', 'paid', 'payment_failed'),
        allowNull: false,
        defaultValue: 'pending',
      },
      stripe_invoice_id: {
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
      await queryInterface.addIndex('orders', ['merchant_id'], {
        name: 'orders_merchant_id_idx',
      });
    } catch (error) {
      const errorMessage = error?.message || String(error);
      if (errorMessage.includes('already exists') || errorMessage.includes('duplicate')) {
        console.log('Index orders_merchant_id_idx already exists, skipping');
      } else {
        throw error;
      }
    }

    try {
      await queryInterface.addIndex('orders', ['stripe_invoice_id'], {
        name: 'orders_stripe_invoice_id_idx',
      });
    } catch (error) {
      const errorMessage = error?.message || String(error);
      if (errorMessage.includes('already exists') || errorMessage.includes('duplicate')) {
        console.log('Index orders_stripe_invoice_id_idx already exists, skipping');
      } else {
        throw error;
      }
    }

    try {
      await queryInterface.addIndex('orders', ['status'], {
        name: 'orders_status_idx',
      });
    } catch (error) {
      const errorMessage = error?.message || String(error);
      if (errorMessage.includes('already exists') || errorMessage.includes('duplicate')) {
        console.log('Index orders_status_idx already exists, skipping');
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
        AND table_name = 'orders'
      );`
    );

    if (!tableExists[0][0].exists) {
      console.log('Table orders does not exist, skipping deletion');
      return;
    }

    await queryInterface.dropTable('orders');
  },
};
