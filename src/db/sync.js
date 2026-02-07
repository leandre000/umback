const { sequelize, Field, Company, Wallet } = require('./models');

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
    // Check if fields already exist
    const fieldCount = await Field.count();

    if (fieldCount === 0) {
        // Create sample Fields
        const fields = await Field.bulkCreate([
            {
                name: 'TECH',
                description: 'Technology and Software Development',
                iconUrl: 'https://example.com/tech-icon.png'
            },
            {
                name: 'Visual & Audio Communication',
                description: 'Film, Graphics, and Audio Engineering',
                iconUrl: 'https://example.com/media-icon.png'
            },
            {
                name: 'Business & Entrepreneurship',
                description: 'Business management and startup strategies',
                iconUrl: 'https://example.com/biz-icon.png'
            }
        ]);
        console.log('✅ Fields seeded');

        // Map fields to variables for company creation
        const techField = fields.find(f => f.name === 'TECH');
        const mediaField = fields.find(f => f.name === 'Visual & Audio Communication');

        // Create sample Companies
        const companies = await Company.bulkCreate([
            {
                fieldId: techField.id,
                name: 'Dreamize Africa',
                description: 'Tech innovation and software solutions',
                monthlyPrice: 50.00
            },
            {
                fieldId: techField.id,
                name: 'Byose Tech',
                description: 'Hardware and systems engineering',
                monthlyPrice: 45.00
            },
            {
                fieldId: mediaField.id,
                name: 'Green Land Film & Television School',
                description: 'Professional filmmaking and production',
                monthlyPrice: 60.00
            }
        ]);
        console.log('✅ Companies seeded');

        // Create Umbrella wallet
        await Wallet.create({
            type: 'umbrella',
            balance: 0
        });
        console.log('✅ Umbrella wallet created');

        // Create Company wallets
        for (const company of companies) {
            await Wallet.create({
                type: 'company',
                companyId: company.id,
                balance: 0
            });
        }
        console.log('✅ Company wallets created');

    } else {
        console.log('ℹ️ Data already exists, skipping seed');
    }
}

syncDatabase();
