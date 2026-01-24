import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '@config/database';

interface SubscriptionPlanAttributes {
  id: string;
  stripe_price_id: string;
  stripe_product_id?: string | null;
  name: string;
  description?: string | null;
  amount: number;
  currency: string;
  interval: 'month' | 'year' | 'week' | 'day';
  interval_count: number;
  is_active: boolean;
  created_at?: Date;
  updated_at?: Date;
}

interface SubscriptionPlanCreationAttributes extends Optional<SubscriptionPlanAttributes, 'id' | 'stripe_product_id' | 'description' | 'is_active' | 'created_at' | 'updated_at'> {}

class SubscriptionPlan extends Model<SubscriptionPlanAttributes, SubscriptionPlanCreationAttributes> implements SubscriptionPlanAttributes {
  declare id: string;
  declare stripe_price_id: string;
  declare stripe_product_id: string | null;
  declare name: string;
  declare description: string | null;
  declare amount: number;
  declare currency: string;
  declare interval: 'month' | 'year' | 'week' | 'day';
  declare interval_count: number;
  declare is_active: boolean;
  declare readonly created_at: Date;
  declare readonly updated_at: Date;
}

SubscriptionPlan.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    stripe_price_id: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
    },
    stripe_product_id: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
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
    interval: {
      type: DataTypes.ENUM('month', 'year', 'week', 'day'),
      allowNull: false,
      defaultValue: 'month',
    },
    interval_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    sequelize,
    tableName: 'subscription_plans',
    timestamps: true,
    underscored: true,
  }
);

export default SubscriptionPlan;
