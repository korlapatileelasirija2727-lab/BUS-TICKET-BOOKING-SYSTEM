const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ─── In-memory data ────────────────────────────────────────────────────────────

const buses = [
  { id: 'BG-1042', name: 'BusGo Express',     type: 'AC Sleeper',        dep: '06:00', arr: '12:30', dur: '6h 30m', fare: 680, seats: 38, booked: [2,5,8,11,14,18,22,25,28,30], ladies: [1,3],  rating: 4.5, amenities: ['WiFi','Charging','Blanket'] },
  { id: 'BG-2017', name: 'Royal Travels',      type: 'AC Semi-Sleeper',   dep: '08:30', arr: '14:00', dur: '5h 30m', fare: 520, seats: 40, booked: [1,4,7,10,13,16,19,24,27,32], ladies: [2,6],  rating: 4.2, amenities: ['Charging','Water'] },
  { id: 'BG-3098', name: 'Greenline Luxury',   type: 'Non-AC Seater',     dep: '10:00', arr: '17:30', dur: '7h 30m', fare: 380, seats: 44, booked: [3,6,9,15,20,26,31,38],       ladies: [1,5],  rating: 3.9, amenities: ['Water'] },
  { id: 'BG-4055', name: 'Parveen Travels',    type: 'Volvo Multi-Axle',  dep: '14:00', arr: '20:00', dur: '6h 00m', fare: 850, seats: 36, booked: [2,7,12,17,22,27],            ladies: [3,8],  rating: 4.7, amenities: ['WiFi','Charging','Blanket','Snacks'] },
  { id: 'BG-5021', name: 'Orange Tours',       type: 'AC Sleeper',        dep: '21:30', arr: '06:00', dur: '8h 30m', fare: 750, seats: 34, booked: [1,4,9,14,19,24],             ladies: [2,6],  rating: 4.3, amenities: ['WiFi','Charging'] },
];

const extras = [
  { id: 'meal',      name: 'Meal Pack',          price: 120, icon: '🍱', desc: 'Veg / Non-veg meal box' },
  { id: 'water',     name: 'Water Bottle',        price: 30,  icon: '💧', desc: '1L sealed water bottle' },
  { id: 'pillow',    name: 'Travel Pillow',       price: 80,  icon: '🛏️', desc: 'Neck support pillow' },
  { id: 'insurance', name: 'Travel Insurance',    price: 99,  icon: '🛡️', desc: 'Trip coverage' },
  { id: 'priority',  name: 'Priority Boarding',   price: 50,  icon: '⚡', desc: 'Board first, skip queue' },
  { id: 'wifi',      name: 'Premium WiFi',        price: 60,  icon: '📶', desc: 'High-speed internet' },
];

const payMethods = [
  { id: 'phonepe',  name: 'PhonePe',      sub: 'UPI payment via PhonePe app',         color: '#5f259f', textColor: '#fff', initials: 'Pe',  deepLink: 'phonepe://pay' },
  { id: 'gpay',     name: 'Google Pay',   sub: 'UPI payment via Google Pay',          color: '#1a73e8', textColor: '#fff', initials: 'G',   deepLink: 'tez://upi/pay' },
  { id: 'paytm',    name: 'Paytm',        sub: 'Wallet or UPI via Paytm',             color: '#002970', textColor: '#fff', initials: 'Pt',  deepLink: 'paytmmp://pay' },
  { id: 'bhim',     name: 'BHIM UPI',     sub: 'Direct UPI bank transfer',            color: '#0070bb', textColor: '#fff', initials: 'UPI', deepLink: 'upi://pay' },
  { id: 'amazon',   name: 'Amazon Pay',   sub: 'Pay via Amazon Pay balance',          color: '#ff9900', textColor: '#fff', initials: 'a',   deepLink: 'amznpay://' },
  { id: 'netbank',  name: 'Net Banking',  sub: 'Transfer from your bank directly',    color: '#1e3a5f', textColor: '#fff', initials: 'NB',  deepLink: null },
];

// In-memory bookings store (replace with DB in production)
const bookings = [];

// ─── Users (in-memory; replace with DB + bcrypt in production) ─────────────────
const users = [];

// ─── API Routes ────────────────────────────────────────────────────────────────

// GET /api/buses?from=&to=&date=
app.get('/api/buses', (req, res) => {
  const { from, to, date } = req.query;
  if (!from || !to || !date) {
    return res.status(400).json({ error: 'from, to, and date are required.' });
  }
  if (from.toLowerCase() === to.toLowerCase()) {
    return res.status(400).json({ error: 'Departure and destination cannot be the same.' });
  }
  // Return all buses (extend with route filtering if needed)
  res.json({ buses, count: buses.length, from, to, date });
});

// GET /api/buses/:id  — single bus detail
app.get('/api/buses/:id', (req, res) => {
  const bus = buses.find(b => b.id.toLowerCase() === req.params.id.toLowerCase());
  if (!bus) return res.status(404).json({ error: 'Bus not found.' });
  res.json(bus);
});

// GET /api/extras
app.get('/api/extras', (req, res) => {
  res.json(extras);
});

// GET /api/pay-methods
app.get('/api/pay-methods', (req, res) => {
  res.json(payMethods);
});

// POST /api/bookings  — create booking
app.post('/api/bookings', (req, res) => {
  const { busId, seats, passengerName, passengerPhone, passengerEmail, selectedExtras, payMethodId, from, to, date } = req.body;

  if (!busId || !seats?.length || !passengerName || !passengerPhone || !passengerEmail || !payMethodId || !from || !to || !date) {
    return res.status(400).json({ error: 'Missing required booking fields.' });
  }

  const bus = buses.find(b => b.id === busId);
  if (!bus) return res.status(404).json({ error: 'Bus not found.' });

  // Check seat availability
  const unavailable = seats.filter(s => bus.booked.includes(s));
  if (unavailable.length > 0) {
    return res.status(409).json({ error: `Seats ${unavailable.join(', ')} are already booked.` });
  }

  // Mark seats as booked
  bus.booked.push(...seats);

  // Calculate fare
  const base = seats.length * bus.fare;
  const extraTotal = (selectedExtras || []).reduce((sum, id) => {
    const e = extras.find(x => x.id === id);
    return sum + (e ? e.price : 0);
  }, 0);
  const tax = Math.round((base + extraTotal) * 0.05);
  const totalFare = base + extraTotal + tax;

  const bookingId = 'BG' + Date.now().toString().slice(-6);
  const booking = {
    bookingId,
    busId,
    busName: bus.name,
    busType: bus.type,
    from,
    to,
    date,
    dep: bus.dep,
    arr: bus.arr,
    seats,
    passengerName,
    passengerPhone,
    passengerEmail,
    selectedExtras: selectedExtras || [],
    payMethodId,
    base,
    extraTotal,
    tax,
    totalFare,
    createdAt: new Date().toISOString(),
  };
  bookings.push(booking);

  res.status(201).json({ success: true, booking });
});

// GET /api/bookings/:id
app.get('/api/bookings/:id', (req, res) => {
  const booking = bookings.find(b => b.bookingId === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });
  res.json(booking);
});

// GET /api/track/:busIdOrBookingId
app.get('/api/track/:ref', (req, res) => {
  const ref = req.params.ref;
  const bus = buses.find(b => b.id.toLowerCase() === ref.toLowerCase());
  const booking = bookings.find(b => b.bookingId === ref);

  const matchedBus = bus || (booking ? buses.find(b => b.id === booking.busId) : null);
  if (!matchedBus) return res.status(404).json({ error: 'No bus found for that reference.' });

  const stopsMap = {
    'Hyderabad-Bangalore': ['Kurnool', 'Anantapur'],
    'Hyderabad-Chennai':   ['Nellore', 'Gudur'],
    'Bangalore-Mumbai':    ['Pune', 'Kolhapur'],
    'Chennai-Mumbai':      ['Goa', 'Ratnagiri'],
  };
  const from = booking?.from || 'Hyderabad';
  const to   = booking?.to   || 'Bangalore';
  const key  = `${from}-${to}`;
  const revKey = `${to}-${from}`;
  const stops = stopsMap[key] || stopsMap[revKey] || ['Midway Stop 1', 'Midway Stop 2'];

  // Simulated progress (deterministic based on time)
  const progress = Math.min(42 + Math.floor((Date.now() / 60000) % 50), 92);
  const remaining = Math.round(((100 - progress) / 100) * 480);
  const speed = 65 + Math.floor(Math.random() * 15);

  res.json({
    busId: matchedBus.id,
    busName: matchedBus.name,
    status: 'On Route',
    from,
    to,
    stops,
    progress,
    speed,
    eta: `${Math.floor(remaining / 60)}h ${remaining % 60}m`,
    distanceLeft: Math.round((100 - progress) * 2.2),
    nextStop: progress < 32 ? stops[0] : progress < 60 ? stops[1] : to,
  });
});

// POST /api/auth/register
app.post('/api/auth/register', (req, res) => {
  const { name, email, phone, password } = req.body;
  if (!name || !email || !phone || !password) {
    return res.status(400).json({ error: 'All fields required.' });
  }
  if (users.find(u => u.email === email)) {
    return res.status(409).json({ error: 'Email already registered.' });
  }
  // NOTE: In production, hash the password with bcrypt before storing.
  const user = { id: 'U' + Date.now(), name, email, phone, password };
  users.push(user);
  res.status(201).json({ success: true, user: { id: user.id, name, email, phone } });
});

// POST /api/auth/login
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required.' });
  const user = users.find(u => u.email === email && u.password === password);
  if (!user) return res.status(401).json({ error: 'Invalid email or password.' });
  res.json({ success: true, user: { id: user.id, name: user.name, email: user.email, phone: user.phone } });
});

// ─── Start ─────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅  BusGo backend running at http://localhost:${PORT}`);
  console.log(`   API base: http://localhost:${PORT}/api`);
  console.log(`   Frontend: http://localhost:${PORT}`);
});
