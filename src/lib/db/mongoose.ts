import mongoose from 'mongoose'

if (!process.env.MONGODB_URI) {
  throw new Error('MONGODB_URI environment variable is not defined')
}

const MONGODB_URI = process.env.MONGODB_URI

type MongooseCache = {
  conn: typeof mongoose | null
  promise: Promise<typeof mongoose> | null
}

declare global {
  var mongooseCache: MongooseCache | undefined
}

// Use a more specific global variable name to avoid conflicts
if (!global.mongooseCache) {
  global.mongooseCache = { conn: null, promise: null }
}

const cached = global.mongooseCache

// Connection event listeners
mongoose.connection.on('connected', () => {
  console.log('[CRON] ✅ Mongoose connected to MongoDB')
  console.log('[CRON] Database:', mongoose.connection.db?.databaseName)
})

mongoose.connection.on('error', (err) => {
  console.error('[CRON] ❌ Mongoose connection error:', err)
})

mongoose.connection.on('disconnected', () => {
  console.log('[CRON] ⚠️  Mongoose disconnected from MongoDB')
})

async function connectDB() {
  if (cached.conn) {
    console.log('[CRON] Using cached MongoDB connection')
    return cached.conn
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
    }

    console.log('[CRON] Initiating new MongoDB connection...')
    cached.promise = mongoose
      .connect(MONGODB_URI, opts)
      .then((mongoose) => {
        console.log('[CRON] ✅ MongoDB connection established')
        console.log(
          '[CRON] Connected to database:',
          mongoose.connection.db?.databaseName
        )
        return mongoose
      })
      .catch((error) => {
        console.error('[CRON] ❌ MongoDB connection error:', error)
        cached.promise = null // Reset on error
        throw error
      })
  }

  try {
    cached.conn = await cached.promise
  } catch (e) {
    cached.promise = null
    throw e
  }

  return cached.conn
}

export default connectDB
