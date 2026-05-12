const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const TravelOffice = require('./src/models/travelOffice');

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB');

  const filePath = path.join(__dirname, 'sufar_traveloffices.json');
  const rawData = JSON.parse(fs.readFileSync(filePath, 'utf-8'));

  const offices = rawData.map(doc => {
    const reviews = (doc.reviews || []).map(r => ({
      name: r.name || '',
      comment: r.comment || '',
      rating: r.rating || 0,
      date: r.date?.$date ? new Date(r.date.$date) : new Date(),
    }));

    let services = doc.services || [];
    if (typeof services === 'string') {
      services = services.split(/\s{2,}|\n/).map(s => s.trim()).filter(Boolean);
    }

    let certifications = doc.certifications || [];
    if (typeof certifications === 'string') {
      certifications = certifications ? [certifications] : [];
    }

    return {
      name: doc.name,
      logo: doc.logo || '',
      description: doc.description || '',
      email: doc.email || '',
      phone: doc.phone || '',
      website: doc.website || '',
      location: {
        address: doc.location?.address || '',
        city: doc.location?.city || '',
        country: doc.location?.country || '',
        mapLink: doc.location?.mapLink || '',
      },
      services,
      certifications,
      rating: doc.rating || 0,
      reviewsCount: doc.reviewsCount || reviews.length,
      stats: {
        totalBookings: doc.stats?.totalBookings || 0,
        countriesCovered: doc.stats?.countriesCovered || 0,
        yearsInBusiness: doc.stats?.yearsInBusiness || 0,
        customerSatisfaction: doc.stats?.customerSatisfaction || 0,
      },
      reviews,
      isActive: doc.isActive !== undefined ? doc.isActive : true,
    };
  });

  await TravelOffice.deleteMany({});
  console.log('Cleared existing travel offices');

  await TravelOffice.insertMany(offices, { ordered: false });
  console.log('Seeded ' + offices.length + ' travel offices');

  await mongoose.disconnect();
  console.log('Done!');
}

seed().catch(err => {
  console.error(err);
  process.exit(1);
});
