import bcrypt from 'bcryptjs';
import prisma from '../config/db.js';

async function main() {
  console.log('🌱 Starting database seeding...');

  // 1. Clear database
  await prisma.message.deleteMany();
  await prisma.interest.deleteMany();
  await prisma.compatibilityScore.deleteMany();
  await prisma.roomListing.deleteMany();
  await prisma.tenantProfile.deleteMany();
  await prisma.user.deleteMany();

  console.log('🧹 Cleared existing database records.');

  // 2. Encrypt passwords
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash('password123', salt);

  // 3. Create Admin
  const admin = await prisma.user.create({
    data: {
      name: 'Platform Admin',
      email: 'admin@test.com',
      passwordHash,
      role: 'ADMIN'
    }
  });
  console.log(`👤 Created Admin: ${admin.email}`);

  // 4. Create Owners
  const owner1 = await prisma.user.create({
    data: {
      name: 'John Owner',
      email: 'owner1@test.com',
      passwordHash,
      role: 'OWNER'
    }
  });
  const owner2 = await prisma.user.create({
    data: {
      name: 'Sarah Landlady',
      email: 'owner2@test.com',
      passwordHash,
      role: 'OWNER'
    }
  });
  console.log(`👤 Created Owners: ${owner1.email}, ${owner2.email}`);

  // 5. Create Tenants
  const tenant1 = await prisma.user.create({
    data: {
      name: 'David Tenant',
      email: 'tenant1@test.com',
      passwordHash,
      role: 'TENANT'
    }
  });
  const tenant2 = await prisma.user.create({
    data: {
      name: 'Emily Roommate',
      email: 'tenant2@test.com',
      passwordHash,
      role: 'TENANT'
    }
  });
  console.log(`👤 Created Tenants: ${tenant1.email}, ${tenant2.email}`);

  // 6. Create Tenant Profiles
  const profile1 = await prisma.tenantProfile.create({
    data: {
      userId: tenant1.id,
      preferredLocation: 'Downtown',
      minBudget: 600,
      maxBudget: 1100,
      moveInDate: new Date('2026-08-01')
    }
  });

  const profile2 = await prisma.tenantProfile.create({
    data: {
      userId: tenant2.id,
      preferredLocation: 'West Suburbs',
      minBudget: 400,
      maxBudget: 750,
      moveInDate: new Date('2026-09-01')
    }
  });
  console.log('📄 Created Tenant Profiles.');

  // 7. Create Listings
  const listing1 = await prisma.roomListing.create({
    data: {
      ownerId: owner1.id,
      location: 'Downtown Core Center',
      rent: 950,
      availableFrom: new Date('2026-08-01'),
      roomType: 'SINGLE',
      furnishingStatus: 'FURNISHED',
      photoUrl: null
    }
  });

  const listing2 = await prisma.roomListing.create({
    data: {
      ownerId: owner1.id,
      location: 'North Suburbs Area',
      rent: 550,
      availableFrom: new Date('2026-08-15'),
      roomType: 'SHARED',
      furnishingStatus: 'SEMI_FURNISHED',
      photoUrl: null
    }
  });

  const listing3 = await prisma.roomListing.create({
    data: {
      ownerId: owner2.id,
      location: 'West Suburbs Close to Station',
      rent: 700,
      availableFrom: new Date('2026-09-01'),
      roomType: 'STUDIO',
      furnishingStatus: 'UNFURNISHED',
      photoUrl: null
    }
  });

  const listing4 = await prisma.roomListing.create({
    data: {
      ownerId: owner2.id,
      location: 'Downtown Highrise',
      rent: 1400,
      availableFrom: new Date('2026-08-01'),
      roomType: 'SINGLE',
      furnishingStatus: 'FURNISHED',
      photoUrl: null
    }
  });

  console.log('🏠 Created Room Listings.');
  console.log('✅ Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
