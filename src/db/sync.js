const { sequelize, Wing, Wallet } = require('./models');

async function syncDatabase() {
    try {
        // Sync all models with the database
        await sequelize.sync({ alter: true });
        console.log('✅ Database synchronized successfully');

        // Seed initial data
        await seedData();

        console.log('✅ Database setup complete');
        process.exit(0);
    } catch (error) {
        console.error('❌ Error syncing database:', error);
        process.exit(1);
    }
}

async function seedData() {
    // Check if wings already exist
    const wingCount = await Wing.count();
    if (wingCount === 0) {
        // Create sample wings
        const wings = await Wing.bulkCreate([
            {
                name: 'Software Development',
                description: 'Learn programming and software engineering',
                guidanceDocument: 'https://example.com/sw-guide.pdf'
            },
            {
                name: 'Data Science',
                description: 'Master data analysis and machine learning',
                guidanceDocument: 'https://example.com/ds-guide.pdf'
            },
            {
                name: 'UX Design',
                description: 'Create beautiful user experiences',
                guidanceDocument: 'https://example.com/ux-guide.pdf'
            }
        ]);
        console.log('✅ Wings seeded');

        // Create Umbrella wallet
        await Wallet.create({
            type: 'umbrella',
            balance: 0
        });
        console.log('✅ Umbrella wallet created');

        // Create Wing wallets
        for (const wing of wings) {
            await Wallet.create({
                type: 'wing',
                wingId: wing.id,
                balance: 0
            });
        }
        console.log('✅ Wing wallets created');
    } else {
        console.log('ℹ️ Data already exists, skipping seed');
    }
}

syncDatabase();
