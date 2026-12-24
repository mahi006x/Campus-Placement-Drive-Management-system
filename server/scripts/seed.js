const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('../models/User');
const Drive = require('../models/Drive');
const Registration = require('../models/Registration');
const KnowledgeChunk = require('../models/KnowledgeChunk');

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Extract all hostnames from a mongodb:// or mongodb+srv:// URI.
 * Supports multi-host seedlist URIs and IPv6 literals like [::1]:27017.
 * @param {string} uri
 * @returns {string[] | null} Lowercased hostnames, or null if URI cannot be parsed
 */
function parseMongoHosts(uri) {
  if (typeof uri !== 'string') return null;
  const trimmed = uri.trim();
  const match = /^mongodb(?:\+srv)?:\/\/([^/?#]+)/i.exec(trimmed);
  if (!match) return null;

  let authority = match[1];
  const atIndex = authority.lastIndexOf('@');
  if (atIndex !== -1) {
    authority = authority.slice(atIndex + 1);
  }

  const rawHosts = authority.split(',').map((part) => part.trim()).filter(Boolean);
  if (rawHosts.length === 0) return null;

  const hosts = [];
  for (const entry of rawHosts) {
    if (entry.startsWith('[')) {
      const endBracket = entry.indexOf(']');
      if (endBracket === -1) return null;
      hosts.push(entry.slice(0, endBracket + 1).toLowerCase());
    } else {
      const colonIndex = entry.indexOf(':');
      const host = (colonIndex === -1 ? entry : entry.slice(0, colonIndex)).toLowerCase();
      if (!host) return null;
      hosts.push(host);
    }
  }

  return hosts;
}

/**
 * Refuse seeding unless ALLOW_SEED=true whenever the URI uses mongodb+srv://
 * or ANY host in the URI is not localhost, 127.0.0.1, or [::1].
 * Fails closed on unparseable URIs.
 * @param {string} uri
 * @param {string} [allowSeed=process.env.ALLOW_SEED]
 */
function assertSafeToSeed(uri, allowSeed = process.env.ALLOW_SEED) {
  if (!uri) {
    throw new Error('MONGODB_URI is not set.');
  }

  if (allowSeed === 'true') {
    return;
  }

  const isSrv = uri.trim().toLowerCase().startsWith('mongodb+srv://');
  const hosts = parseMongoHosts(uri);
  if (isSrv || !hosts || hosts.some((host) => !LOCAL_HOSTS.has(host))) {
    throw new Error(
      'Refusing to seed a non-local MongoDB database without ALLOW_SEED=true. ' +
      'This script deletes all users, drives, registrations, and knowledge chunks.'
    );
  }
}

const seedData = async (uri = process.env.MONGODB_URI) => {
  // Safety guard: refuse to wipe any remote database unless explicitly allowed
  assertSafeToSeed(uri);

  let openedConnection = false;

  try {
    // Reuse an existing Mongoose connection when imported by tests/E2E
    if (mongoose.connection.readyState === 0) {
      console.log('Connecting to database for seeding...');
      await mongoose.connect(uri);
      openedConnection = true;
      console.log('Database connected successfully.');
    }

    // Clear existing records
    console.log('Clearing old collections...');
    await User.deleteMany({});
    await Drive.deleteMany({});
    await Registration.deleteMany({});
    await KnowledgeChunk.deleteMany({});
    console.log('Collections cleared.');

    // Seed Admin
    console.log('Creating Admin account...');
    const admin = await User.create({
      name: 'Placement cell Head',
      email: 'admin@college.edu',
      password: 'admin123',
      role: 'admin',
    });
    console.log(`Admin created: ${admin.email}`);

    // Seed Students
    console.log('Creating Student accounts...');
    const students = await User.create([
      {
        name: 'Aarav Sharma',
        email: 'aarav@college.edu',
        password: 'student123',
        role: 'student',
        branch: 'CSE',
        cgpa: 9.20,
        backlogs: 0,
      },
      {
        name: 'Ananya Iyer',
        email: 'ananya@college.edu',
        password: 'student123',
        role: 'student',
        branch: 'ECE',
        cgpa: 7.80,
        backlogs: 1,
      },
      {
        name: 'Rohan Verma',
        email: 'rohan@college.edu',
        password: 'student123',
        role: 'student',
        branch: 'MECH',
        cgpa: 6.50,
        backlogs: 0,
      },
      {
        name: 'Kabir Singh',
        email: 'kabir@college.edu',
        password: 'student123',
        role: 'student',
        branch: 'CIVIL',
        cgpa: 5.80,
        backlogs: 3,
      },
    ]);
    console.log(`Created ${students.length} student accounts.`);

    // Seed Drives
    console.log('Creating Placement Drives...');
    const drivesData = [
      {
        companyName: 'Google',
        role: 'Software Engineer',
        packageLPA: 22.0,
        eligibleBranches: ['CSE', 'ECE'],
        requiredSkills: ['data structures & algorithms', 'system design', 'python', 'java', 'c++'],
        minCGPA: 8.50,
        maxBacklogs: 0,
        driveDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000), // 15 days away
        description: 'Join Google as a Software Engineer. Core problem-solving, algorithms, and system design expertise are expected.',
        seatsAvailable: 5,
        createdBy: admin._id,
      },
      {
        companyName: 'TCS Ninja',
        role: 'Systems Engineer',
        packageLPA: 3.6,
        eligibleBranches: ['CSE', 'ECE', 'MECH', 'EEE', 'CIVIL'],
        requiredSkills: ['java', 'sql', 'python', 'html', 'css'],
        minCGPA: 6.00,
        maxBacklogs: 2,
        driveDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000), // 5 days away
        description: 'TCS Ninja is a mass recruitment drive for entry-level positions. Standard aptitude and basic coding will be tested.',
        seatsAvailable: 50,
        createdBy: admin._id,
      },
      {
        companyName: 'Infosys',
        role: 'Power Programmer',
        packageLPA: 6.2,
        eligibleBranches: ['CSE', 'ECE', 'EEE'],
        requiredSkills: ['node', 'java', 'sql', 'rest apis', 'data structures & algorithms'],
        minCGPA: 7.50,
        maxBacklogs: 0,
        driveDate: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000), // 8 days away
        description: 'Power Programmer role in Infosys focusing on backend architecture and complex programming models.',
        seatsAvailable: 15,
        createdBy: admin._id,
      },
      {
        companyName: 'Wipro Turbo',
        role: 'Project Engineer',
        packageLPA: 6.5,
        eligibleBranches: ['CSE', 'ECE'],
        requiredSkills: ['react', 'node', 'mongodb', 'sql', 'aws'],
        minCGPA: 7.00,
        maxBacklogs: 1,
        driveDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000), // 10 days away
        description: 'Advanced development track at Wipro. Covers cloud architecture, web applications, and database administration.',
        seatsAvailable: 20,
        createdBy: admin._id,
      },
      {
        companyName: 'Capgemini',
        role: 'Analyst',
        packageLPA: 4.0,
        eligibleBranches: ['CSE', 'ECE', 'EEE'],
        requiredSkills: ['sql', 'java', 'python', 'communication', 'git'],
        minCGPA: 6.50,
        maxBacklogs: 1,
        driveDate: new Date(Date.now() + 12 * 24 * 60 * 60 * 1000), // 12 days away
        description: 'Consultant/Analyst hiring for global business client service support. Standard coding round + behavioral interview.',
        seatsAvailable: 25,
        createdBy: admin._id,
      },
      {
        companyName: 'Cognizant GenC Elevate',
        role: 'Software Engineer',
        packageLPA: 4.5,
        eligibleBranches: ['CSE', 'ECE'],
        requiredSkills: ['javascript', 'react', 'node', 'sql', 'git'],
        minCGPA: 6.50,
        maxBacklogs: 0,
        driveDate: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000), // 4 days away
        description: 'Cognizant recruitment for students with premium development capabilities. (Demo: Zero seats remaining)',
        seatsAvailable: 0, // 0 seats left to test seatsAvailable exhaustion logic
        createdBy: admin._id,
      },
    ];

    const seededDrives = await Drive.create(drivesData);
    console.log(`Created ${seededDrives.length} placement drives.`);

    console.log('Database seeding successfully finished!');
    return { admin, students, drives: seededDrives };
  } finally {
    if (openedConnection && mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
};

module.exports = { seedData, parseMongoHosts, assertSafeToSeed };

if (require.main === module) {
  dotenv.config();
  seedData()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('Error seeding database:', error.message);
      process.exit(1);
    });
}
