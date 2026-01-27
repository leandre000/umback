// In-memory database for development/testing
// Replace with MongoDB/PostgreSQL in production

class Database {
    constructor() {
        this.users = [];
        this.wings = [];
        this.roadmaps = [];
        this.sessions = [];
        this.payments = [];
        this.wallets = [];
        this.checkups = [];
        this.trainerCapacities = [];
    }

    // User operations
    createUser(user) {
        this.users.push(user);
        return user;
    }

    findUserByEmail(email) {
        return this.users.find(u => u.email === email);
    }

    findUserById(id) {
        return this.users.find(u => u.id === id);
    }

    updateUser(id, updates) {
        const index = this.users.findIndex(u => u.id === id);
        if (index !== -1) {
            this.users[index] = { ...this.users[index], ...updates };
            return this.users[index];
        }
        return null;
    }

    // Wing operations
    createWing(wing) {
        this.wings.push(wing);
        return wing;
    }

    findWingById(id) {
        return this.wings.find(w => w.id === id);
    }

    getAllWings() {
        return this.wings;
    }

    // Roadmap operations
    createRoadmap(roadmap) {
        this.roadmaps.push(roadmap);
        return roadmap;
    }

    findRoadmapById(id) {
        return this.roadmaps.find(r => r.id === id);
    }

    findRoadmapsByStudent(studentId) {
        return this.roadmaps.filter(r => r.studentId === studentId);
    }

    findRoadmapsByTrainer(trainerId) {
        return this.roadmaps.filter(r => r.trainerId === trainerId);
    }

    findPendingRoadmaps() {
        return this.roadmaps.filter(r => r.status === 'pending_approval');
    }

    updateRoadmap(id, updates) {
        const index = this.roadmaps.findIndex(r => r.id === id);
        if (index !== -1) {
            this.roadmaps[index] = { ...this.roadmaps[index], ...updates };
            return this.roadmaps[index];
        }
        return null;
    }

    // Session operations
    createSession(session) {
        this.sessions.push(session);
        return session;
    }

    findSessionById(id) {
        return this.sessions.find(s => s.id === id);
    }

    findSessionsByStudent(studentId) {
        return this.sessions.filter(s => s.studentId === studentId);
    }

    findSessionsByTrainer(trainerId) {
        return this.sessions.filter(s => s.trainerId === trainerId);
    }

    updateSession(id, updates) {
        const index = this.sessions.findIndex(s => s.id === id);
        if (index !== -1) {
            this.sessions[index] = { ...this.sessions[index], ...updates };
            return this.sessions[index];
        }
        return null;
    }

    // Payment operations
    createPayment(payment) {
        this.payments.push(payment);
        return payment;
    }

    findPaymentsByStudent(studentId) {
        return this.payments.filter(p => p.studentId === studentId);
    }

    // Wallet operations
    createWallet(wallet) {
        this.wallets.push(wallet);
        return wallet;
    }

    findWalletByUserId(userId) {
        return this.wallets.find(w => w.userId === userId);
    }

    findWalletByWingId(wingId) {
        return this.wallets.find(w => w.wingId === wingId);
    }

    findUmbrellaWallet() {
        return this.wallets.find(w => w.type === 'umbrella');
    }

    updateWallet(id, updates) {
        const index = this.wallets.findIndex(w => w.id === id);
        if (index !== -1) {
            this.wallets[index] = { ...this.wallets[index], ...updates };
            return this.wallets[index];
        }
        return null;
    }

    // Checkup operations
    createCheckup(checkup) {
        this.checkups.push(checkup);
        return checkup;
    }

    findCheckupsByStudent(studentId) {
        return this.checkups.filter(c => c.studentId === studentId);
    }

    findCheckupsByMentor(mentorId) {
        return this.checkups.filter(c => c.mentorId === mentorId);
    }

    updateCheckup(id, updates) {
        const index = this.checkups.findIndex(c => c.id === id);
        if (index !== -1) {
            this.checkups[index] = { ...this.checkups[index], ...updates };
            return this.checkups[index];
        }
        return null;
    }

    // Trainer capacity operations
    createTrainerCapacity(capacity) {
        this.trainerCapacities.push(capacity);
        return capacity;
    }

    findCapacityByTrainer(trainerId) {
        return this.trainerCapacities.find(c => c.trainerId === trainerId);
    }

    updateTrainerCapacity(trainerId, updates) {
        const index = this.trainerCapacities.findIndex(c => c.trainerId === trainerId);
        if (index !== -1) {
            this.trainerCapacities[index] = { ...this.trainerCapacities[index], ...updates };
            return this.trainerCapacities[index];
        }
        return null;
    }

    // Seed initial data
    seedData() {
        // Create sample wings
        const wings = [
            { id: 'wing-1', name: 'Software Development', description: 'Learn programming and software engineering', guidanceDocument: 'https://example.com/sw-guide.pdf' },
            { id: 'wing-2', name: 'Data Science', description: 'Master data analysis and machine learning', guidanceDocument: 'https://example.com/ds-guide.pdf' },
            { id: 'wing-3', name: 'UX Design', description: 'Create beautiful user experiences', guidanceDocument: 'https://example.com/ux-guide.pdf' }
        ];
        wings.forEach(wing => this.createWing(wing));

        // Create Umbrella wallet
        this.createWallet({
            id: 'wallet-umbrella',
            type: 'umbrella',
            balance: 0,
            transactions: []
        });

        // Create Wing wallets
        wings.forEach(wing => {
            this.createWallet({
                id: `wallet-wing-${wing.id}`,
                wingId: wing.id,
                type: 'wing',
                balance: 0,
                transactions: []
            });
        });
    }
}

const db = new Database();
db.seedData();

module.exports = db;
