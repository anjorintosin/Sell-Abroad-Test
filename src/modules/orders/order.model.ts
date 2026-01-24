import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '@config/database';

interface OrderAttributes {
  id: string;
  merchant_id: string;
  amount: number;
  currency: string;
  status: 'pending' | 'paid' | 'payment_failed';
  stripe_invoice_id?: string | null;
  created_at?: Date;
  updated_at?: Date;
}

interface OrderCreationAttributes extends Optional<OrderAttributes, 'id' | 'stripe_invoice_id' | 'created_at' | 'updated_at'> {}

class Order extends Model<OrderAttributes, OrderCreationAttributes> implements OrderAttributes {
  declare id: string;
  declare merchant_id: string;
  declare amount: number;
  declare currency: string;
  declare status: 'pending' | 'paid' | 'payment_failed';
  declare stripe_invoice_id: string | null;
  declare readonly created_at: Date;
  declare readonly updated_at: Date;
}

Order.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    merchant_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'merchants',
        key: 'id',
      },
    },
    amount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    currency: {
      type: DataTypes.STRING(3),
      allowNull: false,
      defaultValue: 'usd',
    },
    status: {
      type: DataTypes.ENUM('pending', 'paid', 'payment_failed'),
      allowNull: false,
      defaultValue: 'pending',
    },
    stripe_invoice_id: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'orders',
    timestamps: true,
    underscored: true,
  }
);

export default Order;
