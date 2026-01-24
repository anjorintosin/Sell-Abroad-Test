import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '@config/database';

interface MerchantAttributes {
  id: string;
  email: string;
  password_hash: string;
  name: string;
  stripe_customer_id?: string | null;
  created_at?: Date;
  updated_at?: Date;
}

interface MerchantCreationAttributes extends Optional<MerchantAttributes, 'id' | 'stripe_customer_id' | 'created_at' | 'updated_at'> {}

class Merchant extends Model<MerchantAttributes, MerchantCreationAttributes> implements MerchantAttributes {
  declare id: string;
  declare email: string;
  declare password_hash: string;
  declare name: string;
  declare stripe_customer_id: string | null;
  declare readonly created_at: Date;
  declare readonly updated_at: Date;
}

Merchant.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    email: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
      validate: {
        isEmail: true,
      },
    },
    password_hash: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    stripe_customer_id: {
      type: DataTypes.STRING(255),
      allowNull: true,
      unique: true,
    },
  },
  {
    sequelize,
    tableName: 'merchants',
    timestamps: true,
    underscored: true,
  }
);

export default Merchant;
