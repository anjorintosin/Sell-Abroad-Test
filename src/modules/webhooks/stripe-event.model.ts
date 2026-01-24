import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '@config/database';

interface StripeEventAttributes {
  id: string;
  stripe_event_id: string;
  event_type: string;
  processed: boolean;
  processed_at?: Date | null;
  event_data: Record<string, any>;
  created_at?: Date;
  updated_at?: Date;
}

interface StripeEventCreationAttributes extends Optional<StripeEventAttributes, 'id' | 'processed' | 'processed_at' | 'created_at' | 'updated_at'> {}

class StripeEvent extends Model<StripeEventAttributes, StripeEventCreationAttributes> implements StripeEventAttributes {
  declare id: string;
  declare stripe_event_id: string;
  declare event_type: string;
  declare processed: boolean;
  declare processed_at: Date | null;
  declare event_data: Record<string, any>;
  declare readonly created_at: Date;
  declare readonly updated_at: Date;
}

StripeEvent.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    stripe_event_id: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
    },
    event_type: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    processed: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    processed_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    event_data: {
      type: DataTypes.JSONB,
      allowNull: false,
    },
  },
  {
    sequelize,
    tableName: 'stripe_events',
    timestamps: true,
    underscored: true,
  }
);

export default StripeEvent;
