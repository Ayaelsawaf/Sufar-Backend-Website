const Hotel = require('../models/Hotel');
const TravelOffice = require('../models/travelOffice');
const Flight = require('../models/Flight');
const Booking = require('../models/Booking');
const User = require('../models/User');
const Destination = require('../models/Destination');
const jwt = require('jsonwebtoken');

// =============================================
// ADMIN CREDENTIALS (hardcoded — منفصل تماماً عن User login)
// =============================================
const ADMIN_EMAIL = 'admin@gmail.com';
const ADMIN_PASSWORD = 'sufar2026';

// =============================================
// Admin Login
// =============================================
exports.adminLogin = (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: 'Email and password are required' });
        }

        if (email !== ADMIN_EMAIL || password !== ADMIN_PASSWORD) {
            return res.status(401).json({ message: 'Invalid admin credentials' });
        }

        const token = jwt.sign(
            { id: 'admin', role: 'admin', email: ADMIN_EMAIL },
            process.env.JWT_SECRET || 'sufar_secret_key_123',
            { expiresIn: '12h' }
        );

        res.json({
            token,
            user: {
                id: 'admin',
                fullName: 'Admin',
                email: ADMIN_EMAIL,
                role: 'admin',
            }
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// =============================================
// Dashboard Stats
// =============================================
exports.getDashboardStats = async (req, res) => {
    try {
        const [hotelsCount, officesCount, flightsCount, usersCount, bookingsCount] = await Promise.all([
            Hotel.countDocuments(),
            TravelOffice.countDocuments(),
            Flight.countDocuments(),
            User.countDocuments(),
            Booking.countDocuments().catch(() => 0),
        ]);

        res.json({
            hotels: hotelsCount,
            offices: officesCount,
            flights: flightsCount,
            users: usersCount,
            bookings: bookingsCount,
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// =============================================
// HOTELS
// =============================================
exports.getAllHotels = async (req, res) => {
    try {
        const hotels = await Hotel.find().populate('destination', 'name country').sort({ createdAt: -1 });
        res.json(hotels);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.getHotelById = async (req, res) => {
    try {
        const hotel = await Hotel.findById(req.params.id).populate('destination', 'name country');
        if (!hotel) return res.status(404).json({ message: 'Hotel not found' });
        res.json(hotel);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.createHotel = async (req, res) => {
    try {
        const { name, price, rating, accommodations, amenities, location, country, hotelType, image } = req.body;
        const VALID_PROPERTY_TYPES = ['Hotel', 'Resort', 'Villa', 'Apartment', 'Lodge', 'Cabin', 'Hostel'];
        const resolvedType = VALID_PROPERTY_TYPES.includes(hotelType) ? hotelType : 'Hotel';

        if (!name) return res.status(400).json({ message: 'Hotel name is required' });

        // نحاول نلاقي destination مناسبة أو نعمل واحدة جديدة
        let destination = await Destination.findOne({
            $or: [
                { name: { $regex: location || country || 'Egypt', $options: 'i' } },
                { country: { $regex: country || 'Egypt', $options: 'i' } },
            ]
        });

        if (!destination) {
            const destSlug = (location || country || name).toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Date.now();
            destination = await Destination.create({
                name: location || country || name,
                country: country || 'Egypt',
                slug: destSlug,
                description: `${location || name} destination`,
            });
        }

        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '') + '-' + Date.now();

        const hotel = await Hotel.create({
            name,
            slug,
            destination: destination._id,
            description: accommodations || '',
            images: image ? [image] : [],
            stars: Number(rating) || 3,
            startingFrom: Number(price) || 0,
            facilities: amenities || [],
            location: {
                city: location || '',
                country: country || '',
            },
            propertyType: hotelType || 'Hotel',
        });

        res.status(201).json(hotel);
    } catch (error) {
        console.error('createHotel error:', error);
        res.status(500).json({ message: error.message });
    }
};

exports.updateHotel = async (req, res) => {
    try {
        const { name, price, rating, accommodations, amenities, location, country, hotelType, image } = req.body;

        const updateData = {};
        if (name) updateData.name = name;
        if (price !== undefined) updateData.startingFrom = Number(price);
        if (rating !== undefined) updateData.stars = Number(rating);
        if (accommodations !== undefined) updateData.description = accommodations;
        if (amenities) updateData.facilities = amenities;
        if (hotelType) updateData.propertyType = hotelType;
        if (image) updateData.images = [image];
        if (location || country) {
            updateData.location = {
                city: location || '',
                country: country || '',
            };
        }

        const hotel = await Hotel.findByIdAndUpdate(req.params.id, updateData, { new: true, runValidators: true });
        if (!hotel) return res.status(404).json({ message: 'Hotel not found' });

        res.json(hotel);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.deleteHotel = async (req, res) => {
    try {
        const hotel = await Hotel.findByIdAndDelete(req.params.id);
        if (!hotel) return res.status(404).json({ message: 'Hotel not found' });
        res.json({ message: 'Hotel deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// =============================================
// TRAVEL OFFICES
// =============================================
exports.getAllOffices = async (req, res) => {
    try {
        const offices = await TravelOffice.find().sort({ createdAt: -1 });
        res.json(offices);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.getOfficeById = async (req, res) => {
    try {
        const office = await TravelOffice.findById(req.params.id);
        if (!office) return res.status(404).json({ message: 'Office not found' });
        res.json(office);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.createOffice = async (req, res) => {
    try {
        const office = await TravelOffice.create(req.body);
        res.status(201).json(office);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.updateOffice = async (req, res) => {
    try {
        const office = await TravelOffice.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
        if (!office) return res.status(404).json({ message: 'Office not found' });
        res.json(office);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.deleteOffice = async (req, res) => {
    try {
        const office = await TravelOffice.findByIdAndDelete(req.params.id);
        if (!office) return res.status(404).json({ message: 'Office not found' });
        res.json({ message: 'Office deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// =============================================
// FLIGHTS
// =============================================
exports.getAllFlights = async (req, res) => {
    try {
        const flights = await Flight.find().sort({ createdAt: -1 });
        res.json(flights);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.getFlightById = async (req, res) => {
    try {
        const flight = await Flight.findById(req.params.id);
        if (!flight) return res.status(404).json({ message: 'Flight not found' });
        res.json(flight);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.createFlight = async (req, res) => {
    try {
        const flight = await Flight.create(req.body);
        res.status(201).json(flight);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.updateFlight = async (req, res) => {
    try {
        const flight = await Flight.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
        if (!flight) return res.status(404).json({ message: 'Flight not found' });
        res.json(flight);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.deleteFlight = async (req, res) => {
    try {
        const flight = await Flight.findByIdAndDelete(req.params.id);
        if (!flight) return res.status(404).json({ message: 'Flight not found' });
        res.json({ message: 'Flight deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};
