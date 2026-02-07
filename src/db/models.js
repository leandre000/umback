const { DataTypes } = require('sequelize');
const sequelize = require('./config');

// User Model
const User = sequelize.define('User', {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
    },
    email: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
        validate: { isEmail: true }
    },
    password: {
        type: DataTypes.STRING,
        allowNull: false
    },
    firstName: {
        type: DataTypes.STRING,
        allowNull: false
    },
    lastName: {
        type: DataTypes.STRING,
        allowNull: false
    },
    role: {
        type: DataTypes.ENUM('super_admin', 'mentor', 'trainer', 'student'),
        allowNull: false
    },
    isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    },
    hasActivePayment: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    companyId: {
        type: DataTypes.UUID,
        allowNull: true
    },
    hasReadGuidance: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    hasApprovedRoadmap: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    }
}, { timestamps: true });

// Field Model
const Field = sequelize.define('Field', {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true
    },
    description: {
        type: DataTypes.TEXT
    },
    iconUrl: {
        type: DataTypes.STRING
    }
}, { timestamps: true });

// Company Model (formerly Wing)
const Company = sequelize.define('Company', {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
    },
    fieldId: {
        type: DataTypes.UUID,
        allowNull: false
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false
    },
    description: {
        type: DataTypes.TEXT
    },
    guidanceDocument: {
        type: DataTypes.STRING
    },
    monthlyPrice: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0.00
    }
}, { timestamps: true });

// Roadmap Model
const Roadmap = sequelize.define('Roadmap', {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
    },
    studentId: {
        type: DataTypes.UUID,
        allowNull: false
    },
    trainerId: {
        type: DataTypes.UUID,
        allowNull: false
    },
    mentorId: {
        type: DataTypes.UUID,
        allowNull: true
    },
    title: {
        type: DataTypes.STRING,
        allowNull: false
    },
    description: {
        type: DataTypes.TEXT
    },
    weeklyHours: {
        type: DataTypes.FLOAT,
        allowNull: false
    },
    monthlyPrice: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    phases: {
        type: DataTypes.JSONB,
        defaultValue: []
    },
    status: {
        type: DataTypes.ENUM('pending_approval', 'approved', 'rejected', 'changes_requested'),
        defaultValue: 'pending_approval'
    },
    currentPhase: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    mentorComments: {
        type: DataTypes.TEXT
    },
    rejectionReason: {
        type: DataTypes.TEXT
    },
    requestedChanges: {
        type: DataTypes.TEXT
    },
    approvedAt: {
        type: DataTypes.DATE
    },
    rejectedAt: {
        type: DataTypes.DATE
    },
    changesRequestedAt: {
        type: DataTypes.DATE
    }
}, { timestamps: true });

// Session Model
const Session = sequelize.define('Session', {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
    },
    studentId: {
        type: DataTypes.UUID,
        allowNull: false
    },
    trainerId: {
        type: DataTypes.UUID,
        allowNull: false
    },
    roadmapId: {
        type: DataTypes.UUID,
        allowNull: false
    },
    scheduledAt: {
        type: DataTypes.DATE,
        allowNull: false
    },
    duration: {
        type: DataTypes.INTEGER, // in minutes
        allowNull: false
    },
    meetLink: {
        type: DataTypes.STRING
    },
    status: {
        type: DataTypes.ENUM('scheduled', 'confirmed', 'flagged', 'rejected'),
        defaultValue: 'scheduled'
    },
    trainerConfirmed: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    trainerConfirmedAt: {
        type: DataTypes.DATE
    },
    studentConfirmed: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    studentConfirmedAt: {
        type: DataTypes.DATE
    },
    earningsProcessed: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    flaggedAt: {
        type: DataTypes.DATE
    },
    flagReason: {
        type: DataTypes.TEXT
    },
    resolvedBy: {
        type: DataTypes.UUID
    },
    resolutionNotes: {
        type: DataTypes.TEXT
    },
    resolvedAt: {
        type: DataTypes.DATE
    }
}, { timestamps: true });

// Payment Model
const Payment = sequelize.define('Payment', {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
    },
    studentId: {
        type: DataTypes.UUID,
        allowNull: false
    },
    roadmapId: {
        type: DataTypes.UUID,
        allowNull: false
    },
    amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    paymentMethod: {
        type: DataTypes.STRING
    },
    transactionRef: {
        type: DataTypes.STRING
    },
    status: {
        type: DataTypes.ENUM('pending', 'completed', 'failed'),
        defaultValue: 'completed'
    },
    validUntil: {
        type: DataTypes.DATE
    },
    companyAmount: {
        type: DataTypes.DECIMAL(10, 2)
    },
    umbrellaAmount: {
        type: DataTypes.DECIMAL(10, 2)
    }
}, { timestamps: true });

// Wallet Model
const Wallet = sequelize.define('Wallet', {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
    },
    type: {
        type: DataTypes.ENUM('trainer', 'company', 'umbrella'),
        allowNull: false
    },
    userId: {
        type: DataTypes.UUID,
        allowNull: true
    },
    companyId: {
        type: DataTypes.UUID,
        allowNull: true
    },
    balance: {
        type: DataTypes.DECIMAL(10, 2),
        defaultValue: 0
    }
}, { timestamps: true });

// WalletTransaction Model
const WalletTransaction = sequelize.define('WalletTransaction', {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
    },
    walletId: {
        type: DataTypes.UUID,
        allowNull: false
    },
    type: {
        type: DataTypes.ENUM('payment_received', 'session_earnings', 'withdrawal'),
        allowNull: false
    },
    amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false
    },
    paymentId: {
        type: DataTypes.UUID
    },
    sessionId: {
        type: DataTypes.UUID
    },
    studentId: {
        type: DataTypes.UUID
    },
    method: {
        type: DataTypes.STRING
    },
    accountDetails: {
        type: DataTypes.STRING
    },
    processedBy: {
        type: DataTypes.UUID
    },
    status: {
        type: DataTypes.ENUM('pending', 'completed', 'failed'),
        defaultValue: 'completed'
    }
}, { timestamps: true });

// TrainerCapacity Model
const TrainerCapacity = sequelize.define('TrainerCapacity', {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
    },
    trainerId: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: true
    },
    weeklyHours: {
        type: DataTypes.FLOAT,
        allowNull: false
    },
    maxStudents: {
        type: DataTypes.INTEGER
    },
    currentStudents: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    }
}, { timestamps: true });

// Checkup Model
const Checkup = sequelize.define('Checkup', {
    id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
    },
    studentId: {
        type: DataTypes.UUID,
        allowNull: false
    },
    mentorId: {
        type: DataTypes.UUID,
        allowNull: false
    },
    scheduledAt: {
        type: DataTypes.DATE,
        allowNull: false
    },
    status: {
        type: DataTypes.ENUM('scheduled', 'completed', 'cancelled'),
        defaultValue: 'scheduled'
    },
    completedAt: {
        type: DataTypes.DATE
    },
    notes: {
        type: DataTypes.TEXT
    },
    approveProgression: {
        type: DataTypes.BOOLEAN,
        defaultValue: false
    },
    nextPhase: {
        type: DataTypes.STRING
    }
}, { timestamps: true });

// Define Associations
Field.hasMany(Company, { foreignKey: 'fieldId', as: 'companies' });
Company.belongsTo(Field, { foreignKey: 'fieldId', as: 'field' });

User.belongsTo(Company, { foreignKey: 'companyId', as: 'company' });
Company.hasMany(User, { foreignKey: 'companyId', as: 'users' }); // Mentors, Trainers, Students

Roadmap.belongsTo(User, { foreignKey: 'studentId', as: 'student' });
Roadmap.belongsTo(User, { foreignKey: 'trainerId', as: 'trainer' });
Roadmap.belongsTo(User, { foreignKey: 'mentorId', as: 'mentor' });
// Roadmap could also belong to Company if needed, but User association is strong enough

Session.belongsTo(User, { foreignKey: 'studentId', as: 'student' });
Session.belongsTo(User, { foreignKey: 'trainerId', as: 'trainer' });
Session.belongsTo(Roadmap, { foreignKey: 'roadmapId', as: 'roadmap' });

Payment.belongsTo(User, { foreignKey: 'studentId', as: 'student' });
Payment.belongsTo(Roadmap, { foreignKey: 'roadmapId', as: 'roadmap' });

Wallet.belongsTo(User, { foreignKey: 'userId', as: 'user' });
Wallet.belongsTo(Company, { foreignKey: 'companyId', as: 'company' });
Wallet.hasMany(WalletTransaction, { foreignKey: 'walletId', as: 'transactions' });

WalletTransaction.belongsTo(Wallet, { foreignKey: 'walletId', as: 'wallet' });

TrainerCapacity.belongsTo(User, { foreignKey: 'trainerId', as: 'trainer' });

Checkup.belongsTo(User, { foreignKey: 'studentId', as: 'student' });
Checkup.belongsTo(User, { foreignKey: 'mentorId', as: 'mentor' });

module.exports = {
    sequelize,
    User,
    Field,
    Company,
    Roadmap,
    Session,
    Payment,
    Wallet,
    WalletTransaction,
    TrainerCapacity,
    Checkup
};
