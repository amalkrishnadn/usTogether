import mongoose from 'mongoose';

const workspaceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Workspace name is required'],
      trim: true,
      minlength: [2, 'Workspace name must be at least 2 characters'],
      maxlength: [80, 'Workspace name cannot exceed 80 characters'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [300, 'Description cannot exceed 300 characters'],
    },
    pairJoinedAt: { type: Date, default: null },
    anniversaryDate: {
      type: Date,
      default: null,
    },
    members: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
      ],
      validate: {
        validator(val) {
          return val.length >= 1 && val.length <= 2;
        },
        message: 'A workspace must have between 1 and 2 members',
      },
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    inviteCode: {
      type: String,
      uppercase: true,
      trim: true,
    },
    inviteCodeExpiresAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

workspaceSchema.index(
  { inviteCode: 1 },
  {
    unique: true,
    partialFilterExpression: { inviteCode: { $type: 'string' } },
  }
);

const Workspace = mongoose.model('Workspace', workspaceSchema);

export default Workspace;
