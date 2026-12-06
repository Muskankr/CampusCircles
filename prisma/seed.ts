import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/**
 * Seeds realistic sample campus gates, active hostel circles, members,
 * and cart items for local prototype demonstration.
 * All seeded rows carry `isSample: true`.
 */
async function main() {
  // Idempotent clean reset of sample data while preserving user-created circles if rerun
  const existingGates = await prisma.campusGate.count();
  if (existingGates > 0) {
    // Refresh sample OPEN circle cutoffs so demos always have active countdowns,
    // without touching user-created circles (isSample: false).
    const now = Date.now();
    const samples = [
      { code: "H4BIRY", mins: 28, minParticipants: 2 },
      { code: "CHAI99", mins: 18, minParticipants: 2 },
      { code: "PIZZA7", mins: 42, minParticipants: 3 },
    ];
    for (const s of samples) {
      await prisma.circle.updateMany({
        where: { code: s.code, isSample: true, status: "OPEN" },
        data: {
          cutoffAt: new Date(now + s.mins * 60 * 1000),
          minParticipants: s.minParticipants,
        },
      });
    }
    await prisma.circle.updateMany({
      where: { code: "LIBTHL", isSample: true, status: "LOCKED" },
      data: { orderStage: "AT_GATE", minParticipants: 2 },
    });
    console.log("Sample gates already seeded; refreshed sample batch timers.");
    return;
  }

  const gateH4 = await prisma.campusGate.create({
    data: {
      campusName: "IIT Tech Campus (Sample)",
      hostelName: "Hostel 4 — Nilgiri Bhawan",
      gateLabel: "H4 Main Porch Gate",
      landmark: "Opposite Night Canteen Cycle Stand",
      walkTimeMins: 2,
      isSample: true,
    },
  });

  const gateH7 = await prisma.campusGate.create({
    data: {
      campusName: "IIT Tech Campus (Sample)",
      hostelName: "Hostel 7 — Sahyadri Wing",
      gateLabel: "H7 South Security Gate",
      landmark: "Near Badminton Court & Parcel Rack",
      walkTimeMins: 3,
      isSample: true,
    },
  });

  const gateGirls = await prisma.campusGate.create({
    data: {
      campusName: "IIT Tech Campus (Sample)",
      hostelName: "Gargi & Maitreyi Residency",
      gateLabel: "East Residency Drop Desk",
      landmark: "Main Guard Cabin Delivery Shelf",
      walkTimeMins: 2,
      isSample: true,
    },
  });

  const gateLibrary = await prisma.campusGate.create({
    data: {
      campusName: "IIT Tech Campus (Sample)",
      hostelName: "Central Academic Quad",
      gateLabel: "24x7 Library East Turnstile",
      landmark: "Next to Coffee Vending Kiosk",
      walkTimeMins: 4,
      isSample: true,
    },
  });

  const now = Date.now();
  const minsFromNow = (mins: number) => new Date(now + mins * 60 * 1000);

  // Sample Circle 1: Active Dinner Biryani Batch
  const circleBiryani = await prisma.circle.create({
    data: {
      code: "H4BIRY",
      title: "Weekend Dum Biryani Drop (Sample)",
      mealType: "DINNER",
      hostelGateId: gateH4.id,
      restaurantId: "sample-spice-route-biryani",
      restaurantName: "Deccan Handi Biryani",
      cuisine: "Hyderabadi • North Indian",
      captainName: "Rohan Verma",
      status: "OPEN",
      cutoffAt: minsFromNow(28),
      targetBudget: 750,
      baseDeliveryFee: 49,
      platformFee: 10,
      packagingFee: 18,
      taxRateBps: 500,
      isSample: true,
    },
  });

  const rohan = await prisma.circleMember.create({
    data: {
      circleId: circleBiryani.id,
      displayName: "Rohan Verma",
      roomNumber: "B-214",
      role: "CAPTAIN",
      upiHandle: "rohan@okaxis",
      settled: true,
    },
  });
  const ananya = await prisma.circleMember.create({
    data: {
      circleId: circleBiryani.id,
      displayName: "Ananya Nair",
      roomNumber: "B-302",
      role: "MEMBER",
      settled: false,
    },
  });
  const kabir = await prisma.circleMember.create({
    data: {
      circleId: circleBiryani.id,
      displayName: "Kabir Mehta",
      roomNumber: "A-118",
      role: "MEMBER",
      settled: false,
    },
  });

  await prisma.circleCartItem.createMany({
    data: [
      {
        circleId: circleBiryani.id,
        memberId: rohan.id,
        menuItemId: "dhb-1",
        itemName: "Hyderabadi Chicken Dum Biryani",
        category: "Biryani Bowls",
        isVeg: false,
        unitPrice: 239,
        quantity: 1,
      },
      {
        circleId: circleBiryani.id,
        memberId: ananya.id,
        menuItemId: "dhb-2",
        itemName: "Subz Nizami Veg Biryani",
        category: "Biryani Bowls",
        isVeg: true,
        unitPrice: 199,
        quantity: 1,
      },
      {
        circleId: circleBiryani.id,
        memberId: kabir.id,
        menuItemId: "dhb-3",
        itemName: "Paneer 65 Starter Box",
        category: "Starters",
        isVeg: true,
        unitPrice: 169,
        quantity: 1,
      },
    ],
  });

  // Sample Circle 2: Late Night Rolls & Chai Batch
  const circleRolls = await prisma.circle.create({
    data: {
      code: "CHAI99",
      title: "Post-Lab Rolls & Chai Run (Sample)",
      mealType: "LATE_NIGHT",
      hostelGateId: gateGirls.id,
      restaurantId: "sample-chai-sutta-canteen",
      restaurantName: "Midnight Roll & Chai Co.",
      cuisine: "Rolls • Momos • Beverages",
      captainName: "Meera Iyer",
      status: "OPEN",
      cutoffAt: minsFromNow(16),
      targetBudget: 500,
      baseDeliveryFee: 39,
      platformFee: 10,
      packagingFee: 12,
      taxRateBps: 500,
      isSample: true,
    },
  });

  const meera = await prisma.circleMember.create({
    data: {
      circleId: circleRolls.id,
      displayName: "Meera Iyer",
      roomNumber: "G-108",
      role: "CAPTAIN",
      settled: true,
    },
  });
  const diya = await prisma.circleMember.create({
    data: {
      circleId: circleRolls.id,
      displayName: "Diya Sharma",
      roomNumber: "G-215",
      role: "MEMBER",
      settled: false,
    },
  });

  await prisma.circleCartItem.createMany({
    data: [
      {
        circleId: circleRolls.id,
        memberId: meera.id,
        menuItemId: "mrc-5",
        itemName: "Adrak Elaichi Chai Flask (Serves 4)",
        category: "Chai & Coolers",
        isVeg: true,
        unitPrice: 129,
        quantity: 1,
      },
      {
        circleId: circleRolls.id,
        memberId: diya.id,
        menuItemId: "mrc-2",
        itemName: "Peri-Peri Paneer Tikka Roll",
        category: "Kathi Rolls",
        isVeg: true,
        unitPrice: 135,
        quantity: 2,
      },
    ],
  });

  // Sample Circle 3: Match Night Pizza Circle
  const circlePizza = await prisma.circle.create({
    data: {
      code: "PIZZA7",
      title: "H7 Common Room Pizza Split (Sample)",
      mealType: "SNACKS",
      hostelGateId: gateH7.id,
      restaurantId: "sample-slice-society-pizza",
      restaurantName: "Hostel Crust Pizzeria",
      cuisine: "Pizzas • Garlic Bread • Pastas",
      captainName: "Arjun Kulkarni",
      status: "OPEN",
      cutoffAt: minsFromNow(42),
      targetBudget: 850,
      baseDeliveryFee: 45,
      platformFee: 10,
      packagingFee: 20,
      taxRateBps: 500,
      isSample: true,
    },
  });

  const arjun = await prisma.circleMember.create({
    data: {
      circleId: circlePizza.id,
      displayName: "Arjun Kulkarni",
      roomNumber: "S-401",
      role: "CAPTAIN",
      settled: true,
    },
  });
  await prisma.circleCartItem.create({
    data: {
      circleId: circlePizza.id,
      memberId: arjun.id,
      menuItemId: "hcp-2",
      itemName: "Smoked Peri-Peri Chicken Pizza 10-inch",
      category: "10-inch Pizzas",
      isVeg: false,
      unitPrice: 279,
      quantity: 1,
    },
  });

  // Sample Circle 4: Library Lunch Locked Example
  const circleLocked = await prisma.circle.create({
    data: {
      code: "LIBTHL",
      title: "Library Wing Combo Batch (Sample)",
      mealType: "LUNCH",
      hostelGateId: gateLibrary.id,
      restaurantId: "sample-punjabi-dhaba-express",
      restaurantName: "Campus Tandoor Junction",
      cuisine: "North Indian • Combos • Thalis",
      captainName: "Siddharth Rao",
      status: "LOCKED",
      orderStage: "AT_GATE",
      cutoffAt: minsFromNow(-10),
      minParticipants: 2,
      targetBudget: 600,
      baseDeliveryFee: 49,
      platformFee: 10,
      packagingFee: 16,
      taxRateBps: 500,
      isSample: true,
    },
  });

  const sid = await prisma.circleMember.create({
    data: {
      circleId: circleLocked.id,
      displayName: "Siddharth Rao",
      roomNumber: "Quad-12",
      role: "CAPTAIN",
      settled: true,
    },
  });
  const tanvi = await prisma.circleMember.create({
    data: {
      circleId: circleLocked.id,
      displayName: "Tanvi Joshi",
      roomNumber: "Quad-09",
      role: "MEMBER",
      settled: true,
    },
  });

  await prisma.circleCartItem.createMany({
    data: [
      {
        circleId: circleLocked.id,
        memberId: sid.id,
        menuItemId: "ctj-1",
        itemName: "Dal Makhani + 2 Butter Naan Bowl",
        category: "Meal Combos",
        isVeg: true,
        unitPrice: 185,
        quantity: 1,
      },
      {
        circleId: circleLocked.id,
        memberId: tanvi.id,
        menuItemId: "ctj-2",
        itemName: "Butter Chicken + Jeera Rice Combo",
        category: "Meal Combos",
        isVeg: false,
        unitPrice: 229,
        quantity: 1,
      },
    ],
  });

  console.log("Seeded Campus Circles sample data successfully.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
