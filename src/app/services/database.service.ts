import { Injectable } from '@angular/core';
import initSqlJs, { Database } from 'sql.js';

export interface User {
  id: number;
  username: string;
  password_hash: string;
  role: string;
  last_login?: string;
  created_at?: string;
}

export interface Site {
  id: number;
  name: string;
  location: string;
  contact_person?: string;
  created_at?: string;
}

export interface Truck {
  id: number;
  registration_number: string;
  capacity: number;
  model?: string;
  status: string;
  created_at?: string;
}

export interface Driver {
  id: number;
  full_name: string;
  license_number: string;
  contact_number?: string;
  status: string;
  created_at?: string;
}

export interface QueueItem {
  id: number;
  truck_registration: string;
  driver_name: string;
  capacity: number;
  time_in_queue: string;
  current_trip_number: number;
  turnaround_time: string;
}

export interface AllocatedTruck {
  id: number;
  allocation_id: string;
  truck_registration: string;
  driver_name: string;
  site_name: string;
  concrete_amount: number;
  concrete_grade: string;
  trip_number: number;
  status: string;
  time_allocated: string;
  wait_time: string;
  turnaround_time?: string;
}

export interface CompletedJob {
  id: number;
  allocation_id: string;
  truck_registration: string;
  driver_name: string;
  site_name: string;
  concrete_amount: number;
  concrete_grade: string;
  trip_number: number;
  daily_trip_count: number;
  total_trip_count: number;
  time_allocated: string;
  time_completed: string;
  total_processing_time: string;
  turnaround_time?: string;
  notes?: string;
  completed_by: string;
}

export interface PerformanceMetrics {
  id: number;
  metric_date: string;
  trucks_processed: number;
  concrete_allocated: number;
  total_wait_time_minutes: number;
  wait_time_count: number;
}

@Injectable({
  providedIn: 'root'
})
export class DatabaseService {
  private db: Database | null = null;
  private isInitialized = false;

  async init(): Promise<void> {
    if (this.isInitialized) return;

    try {
      const SQL = await initSqlJs({
        locateFile: (file: string) => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.8.0/${file}`
      });
      this.db = new SQL.Database();
      await this.createTables();
      this.isInitialized = true;
      console.log('SQLite database initialized successfully');
    } catch (error) {
      console.error('Failed to initialize SQLite:', error);
      throw error;
    }
  }

  private async createTables(): Promise<void> {
    if (!this.db) return;

    const tablesSQL = `
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL,
        last_login DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS sites (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL,
        location TEXT NOT NULL,
        contact_person TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS trucks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        registration_number TEXT UNIQUE NOT NULL,
        capacity REAL NOT NULL,
        model TEXT,
        status TEXT DEFAULT 'available',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS drivers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        license_number TEXT UNIQUE NOT NULL,
        contact_number TEXT,
        status TEXT DEFAULT 'available',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS truck_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        truck_registration TEXT NOT NULL,
        driver_name TEXT NOT NULL,
        capacity REAL NOT NULL,
        time_in_queue DATETIME DEFAULT CURRENT_TIMESTAMP,
        current_trip_number INTEGER DEFAULT 1,
        turnaround_time TEXT DEFAULT '0h 0m'
      );

      CREATE TABLE IF NOT EXISTS allocated_trucks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        allocation_id TEXT UNIQUE NOT NULL,
        truck_registration TEXT NOT NULL,
        driver_name TEXT NOT NULL,
        site_name TEXT NOT NULL,
        concrete_amount REAL NOT NULL,
        concrete_grade TEXT NOT NULL,
        trip_number INTEGER NOT NULL,
        status TEXT DEFAULT 'allocated',
        time_allocated DATETIME DEFAULT CURRENT_TIMESTAMP,
        wait_time TEXT NOT NULL,
        turnaround_time TEXT
      );

      CREATE TABLE IF NOT EXISTS completed_jobs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        allocation_id TEXT NOT NULL,
        truck_registration TEXT NOT NULL,
        driver_name TEXT NOT NULL,
        site_name TEXT NOT NULL,
        concrete_amount REAL NOT NULL,
        concrete_grade TEXT NOT NULL,
        trip_number INTEGER NOT NULL,
        daily_trip_count INTEGER NOT NULL,
        total_trip_count INTEGER NOT NULL,
        time_allocated DATETIME NOT NULL,
        time_completed DATETIME DEFAULT CURRENT_TIMESTAMP,
        total_processing_time TEXT NOT NULL,
        turnaround_time TEXT,
        notes TEXT,
        completed_by TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS performance_metrics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        metric_date DATE UNIQUE NOT NULL,
        trucks_processed INTEGER DEFAULT 0,
        concrete_allocated REAL DEFAULT 0,
        total_wait_time_minutes REAL DEFAULT 0,
        wait_time_count INTEGER DEFAULT 0
      );

      INSERT OR IGNORE INTO users (username, password_hash, role) VALUES 
      ('admin', 'admin123', 'admin'),
      ('security', 'security123', 'security');
    `;

    this.db.exec(tablesSQL);
  }

  // User Management
  async authenticateUser(username: string, password: string): Promise<User | null> {
    if (!this.db) return null;
    try {
      const stmt = this.db.prepare('SELECT * FROM users WHERE username = ? AND password_hash = ?');
      stmt.bind([username, password]);
      const result = stmt.step() ? stmt.getAsObject() as User : null;
      stmt.free();
      return result;
    } catch (error) {
      console.error('Authentication error:', error);
      return null;
    }
  }

  async updateUserLastLogin(userId: number): Promise<void> {
    if (!this.db) return;
    try {
      this.db.run('UPDATE users SET last_login = datetime("now") WHERE id = ?', [userId]);
    } catch (error) {
      console.error('Update last login error:', error);
    }
  }

  // Site Management
  async registerSite(name: string, location: string, contact: string = ''): Promise<boolean> {
    if (!this.db) return false;
    try {
      this.db.run('INSERT INTO sites (name, location, contact_person) VALUES (?, ?, ?)', [name, location, contact]);
      return true;
    } catch (error) {
      console.error('Error registering site:', error);
      return false;
    }
  }

  async getSites(): Promise<Site[]> {
    if (!this.db) return [];
    try {
      const stmt = this.db.prepare('SELECT * FROM sites ORDER BY name');
      const sites: Site[] = [];
      while (stmt.step()) {
        sites.push(stmt.getAsObject() as Site);
      }
      stmt.free();
      return sites;
    } catch (error) {
      console.error('Error getting sites:', error);
      return [];
    }
  }

  async deleteSite(siteId: number): Promise<boolean> {
    if (!this.db) return false;
    try {
      this.db.run('DELETE FROM sites WHERE id = ?', [siteId]);
      return true;
    } catch (error) {
      console.error('Error deleting site:', error);
      return false;
    }
  }

  // Truck Management
  async registerTruck(registration: string, capacity: number, model: string = ''): Promise<boolean> {
    if (!this.db) return false;
    try {
      this.db.run('INSERT INTO trucks (registration_number, capacity, model) VALUES (?, ?, ?)', 
                 [registration.toUpperCase(), capacity, model]);
      return true;
    } catch (error) {
      console.error('Error registering truck:', error);
      return false;
    }
  }

  async getTrucks(): Promise<Truck[]> {
    if (!this.db) return [];
    try {
      const stmt = this.db.prepare('SELECT * FROM trucks ORDER BY registration_number');
      const trucks: Truck[] = [];
      while (stmt.step()) {
        trucks.push(stmt.getAsObject() as Truck);
      }
      stmt.free();
      return trucks;
    } catch (error) {
      console.error('Error getting trucks:', error);
      return [];
    }
  }

  async deleteTruck(truckId: number): Promise<boolean> {
    if (!this.db) return false;
    try {
      this.db.run('DELETE FROM trucks WHERE id = ?', [truckId]);
      return true;
    } catch (error) {
      console.error('Error deleting truck:', error);
      return false;
    }
  }

  // Driver Management
  async registerDriver(name: string, license: string, contact: string = ''): Promise<boolean> {
    if (!this.db) return false;
    try {
      this.db.run('INSERT INTO drivers (full_name, license_number, contact_number) VALUES (?, ?, ?)', 
                 [name, license, contact]);
      return true;
    } catch (error) {
      console.error('Error registering driver:', error);
      return false;
    }
  }

  async getDrivers(): Promise<Driver[]> {
    if (!this.db) return [];
    try {
      const stmt = this.db.prepare('SELECT * FROM drivers ORDER BY full_name');
      const drivers: Driver[] = [];
      while (stmt.step()) {
        drivers.push(stmt.getAsObject() as Driver);
      }
      stmt.free();
      return drivers;
    } catch (error) {
      console.error('Error getting drivers:', error);
      return [];
    }
  }

  async deleteDriver(driverId: number): Promise<boolean> {
    if (!this.db) return false;
    try {
      this.db.run('DELETE FROM drivers WHERE id = ?', [driverId]);
      return true;
    } catch (error) {
      console.error('Error deleting driver:', error);
      return false;
    }
  }

  // Queue Management
  async addToQueue(truckReg: string, driverName: string, capacity: number, tripNumber: number = 1, turnaround: string = '0h 0m'): Promise<boolean> {
    if (!this.db) return false;
    try {
      this.db.run(`INSERT INTO truck_queue 
                  (truck_registration, driver_name, capacity, current_trip_number, turnaround_time) 
                  VALUES (?, ?, ?, ?, ?)`, 
                  [truckReg.toUpperCase(), driverName, capacity, tripNumber, turnaround]);
      return true;
    } catch (error) {
      console.error('Error adding to queue:', error);
      return false;
    }
  }

  async getQueue(): Promise<QueueItem[]> {
    if (!this.db) return [];
    try {
      const stmt = this.db.prepare('SELECT * FROM truck_queue ORDER BY time_in_queue');
      const queue: QueueItem[] = [];
      while (stmt.step()) {
        queue.push(stmt.getAsObject() as QueueItem);
      }
      stmt.free();
      return queue;
    } catch (error) {
      console.error('Error getting queue:', error);
      return [];
    }
  }

  async removeFromQueue(truckReg: string): Promise<boolean> {
    if (!this.db) return false;
    try {
      this.db.run('DELETE FROM truck_queue WHERE truck_registration = ?', [truckReg]);
      return true;
    } catch (error) {
      console.error('Error removing from queue:', error);
      return false;
    }
  }

  // Allocation Management
  async allocateTruck(allocationData: {
    allocationId: string;
    truckReg: string;
    driverName: string;
    siteName: string;
    amount: number;
    grade: string;
    tripNumber: number;
    waitTime: string;
    turnaroundTime?: string;
  }): Promise<boolean> {
    if (!this.db) return false;
    try {
      const { allocationId, truckReg, driverName, siteName, amount, grade, tripNumber, waitTime, turnaroundTime } = allocationData;
      this.db.run(`INSERT INTO allocated_trucks 
                  (allocation_id, truck_registration, driver_name, site_name, concrete_amount, 
                   concrete_grade, trip_number, wait_time, turnaround_time) 
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                  [allocationId, truckReg, driverName, siteName, amount, grade, tripNumber, waitTime, turnaroundTime || '']);
      return true;
    } catch (error) {
      console.error('Error allocating truck:', error);
      return false;
    }
  }

  async getAllocatedTrucks(): Promise<AllocatedTruck[]> {
    if (!this.db) return [];
    try {
      const stmt = this.db.prepare('SELECT * FROM allocated_trucks ORDER BY time_allocated DESC');
      const allocated: AllocatedTruck[] = [];
      while (stmt.step()) {
        allocated.push(stmt.getAsObject() as AllocatedTruck);
      }
      stmt.free();
      return allocated;
    } catch (error) {
      console.error('Error getting allocated trucks:', error);
      return [];
    }
  }

  async updateAllocationStatus(truckReg: string, newStatus: string): Promise<boolean> {
    if (!this.db) return false;
    try {
      this.db.run('UPDATE allocated_trucks SET status = ? WHERE truck_registration = ?', [newStatus, truckReg]);
      return true;
    } catch (error) {
      console.error('Error updating allocation:', error);
      return false;
    }
  }

  async updateAllocationSite(truckReg: string, newSite: string): Promise<boolean> {
    if (!this.db) return false;
    try {
      this.db.run('UPDATE allocated_trucks SET site_name = ? WHERE truck_registration = ?', [newSite, truckReg]);
      return true;
    } catch (error) {
      console.error('Error updating allocation site:', error);
      return false;
    }
  }

  // Completed Jobs Management
  async completeJob(jobData: {
    allocationId: string;
    truckReg: string;
    driverName: string;
    siteName: string;
    amount: number;
    grade: string;
    tripNumber: number;
    dailyTrips: number;
    totalTrips: number;
    timeAllocated: string;
    processingTime: string;
    turnaroundTime?: string;
    notes?: string;
    completedBy: string;
  }): Promise<boolean> {
    if (!this.db) return false;
    try {
      const { allocationId, truckReg, driverName, siteName, amount, grade, tripNumber, dailyTrips, totalTrips, 
              timeAllocated, processingTime, turnaroundTime, notes, completedBy } = jobData;
      this.db.run(`INSERT INTO completed_jobs 
                  (allocation_id, truck_registration, driver_name, site_name, concrete_amount,
                   concrete_grade, trip_number, daily_trip_count, total_trip_count,
                   time_allocated, total_processing_time, turnaround_time, notes, completed_by)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                  [allocationId, truckReg, driverName, siteName, amount, grade, tripNumber, dailyTrips, totalTrips, 
                   timeAllocated, processingTime, turnaroundTime || '', notes || '', completedBy]);
      return true;
    } catch (error) {
      console.error('Error completing job:', error);
      return false;
    }
  }

  async getCompletedJobs(startDate: string | null = null, endDate: string | null = null): Promise<CompletedJob[]> {
    if (!this.db) return [];
    try {
      let sql = 'SELECT * FROM completed_jobs';
      const params: any[] = [];

      if (startDate && endDate) {
        sql += ' WHERE date(time_completed) BETWEEN ? AND ?';
        params.push(startDate, endDate);
      }

      sql += ' ORDER BY time_completed DESC';

      const stmt = this.db.prepare(sql);
      stmt.bind(params);
      
      const jobs: CompletedJob[] = [];
      while (stmt.step()) {
        jobs.push(stmt.getAsObject() as CompletedJob);
      }
      stmt.free();
      return jobs;
    } catch (error) {
      console.error('Error getting completed jobs:', error);
      return [];
    }
  }

  // Performance Metrics
  async updatePerformanceMetrics(date: string, metrics: {
    trucksProcessed: number;
    concreteAllocated: number;
    totalWaitTime: number;
    waitTimeCount: number;
  }): Promise<boolean> {
    if (!this.db) return false;
    try {
      const { trucksProcessed, concreteAllocated, totalWaitTime, waitTimeCount } = metrics;
      this.db.run(`INSERT OR REPLACE INTO performance_metrics 
                  (metric_date, trucks_processed, concrete_allocated, total_wait_time_minutes, wait_time_count)
                  VALUES (?, ?, ?, ?, ?)`,
                  [date, trucksProcessed, concreteAllocated, totalWaitTime, waitTimeCount]);
      return true;
    } catch (error) {
      console.error('Error updating metrics:', error);
      return false;
    }
  }

  async getPerformanceMetrics(date: string): Promise<PerformanceMetrics | null> {
    if (!this.db) return null;
    try {
      const stmt = this.db.prepare('SELECT * FROM performance_metrics WHERE metric_date = ?');
      stmt.bind([date]);
      const result = stmt.step() ? stmt.getAsObject() as PerformanceMetrics : null;
      stmt.free();
      return result;
    } catch (error) {
      console.error('Error getting metrics:', error);
      return null;
    }
  }
}
