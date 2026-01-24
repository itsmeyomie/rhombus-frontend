import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

// Dynamically determine API URL based on current hostname
function getApiUrl(): string {
  const hostname = window.location.hostname;
  const protocol = window.location.protocol;
  // If running on LAN IP, use LAN IP for backend; otherwise use localhost
  const backendHost = hostname === '192.168.1.2' ? '192.168.1.2' : 'localhost';
  return `${protocol}//${backendHost}:8081/api`;
}

const API_URL = getApiUrl();

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  constructor(private http: HttpClient) {}

  // Auth
  login(username: string, password: string): Observable<any> {
    return this.http.post(`${API_URL}/auth/login`, { username, password });
  }

  // Sites
  getSites(): Observable<any[]> {
    return this.http.get<any[]>(`${API_URL}/sites`);
  }
  createSite(site: any): Observable<any> {
    return this.http.post(`${API_URL}/sites`, site);
  }
  deleteSite(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/sites/${id}`);
  }

  // Trucks
  getTrucks(): Observable<any[]> {
    return this.http.get<any[]>(`${API_URL}/trucks`);
  }
  createTruck(truck: any): Observable<any> {
    return this.http.post(`${API_URL}/trucks`, truck);
  }
  deleteTruck(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/trucks/${id}`);
  }

  // Drivers
  getDrivers(): Observable<any[]> {
    return this.http.get<any[]>(`${API_URL}/drivers`);
  }
  createDriver(driver: any): Observable<any> {
    return this.http.post(`${API_URL}/drivers`, driver);
  }
  deleteDriver(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/drivers/${id}`);
  }

  // Queue
  getQueue(): Observable<any[]> {
    return this.http.get<any[]>(`${API_URL}/queue`);
  }
  addToQueue(queue: any): Observable<any> {
    return this.http.post(`${API_URL}/queue`, queue);
  }
  removeFromQueue(truckRegistration: string): Observable<void> {
    return this.http.delete<void>(`${API_URL}/queue/${truckRegistration}`);
  }

  // Allocated
  getAllocated(): Observable<any[]> {
    return this.http.get<any[]>(`${API_URL}/allocated`);
  }
  createAllocation(allocation: any): Observable<any> {
    return this.http.post(`${API_URL}/allocated`, allocation);
  }
  updateAllocation(id: number, allocation: any): Observable<any> {
    return this.http.put(`${API_URL}/allocated/${id}`, allocation);
  }
  deleteAllocation(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/allocated/${id}`);
  }
  getBySite(siteName: string): Observable<any[]> {
    return this.http.get<any[]>(`${API_URL}/allocated/site/${siteName}`);
  }
  getByStatus(status: string): Observable<any[]> {
    return this.http.get<any[]>(`${API_URL}/allocated/status/${status}`);
  }
  getAllocatedByDateRange(startDate: string, endDate: string): Observable<any[]> {
    return this.http.get<any[]>(`${API_URL}/allocated/daterange?startDate=${startDate}&endDate=${endDate}`);
  }

  // Completed
  getCompleted(): Observable<any[]> {
    return this.http.get<any[]>(`${API_URL}/completed`);
  }
  createCompletedJob(job: any): Observable<any> {
    return this.http.post(`${API_URL}/completed`, job);
  }
  getCompletedBySite(siteName: string): Observable<any[]> {
    return this.http.get<any[]>(`${API_URL}/completed/site/${siteName}`);
  }
  getCompletedByDate(date: string): Observable<any[]> {
    return this.http.get<any[]>(`${API_URL}/completed/date/${date}`);
  }
  getCompletedByDateRange(startDate: string, endDate: string): Observable<any[]> {
    return this.http.get<any[]>(`${API_URL}/completed/daterange?startDate=${startDate}&endDate=${endDate}`);
  }
  getCompletedByTruck(truckRegistration: string): Observable<any[]> {
    return this.http.get<any[]>(`${API_URL}/completed/truck/${truckRegistration}`);
  }
  getMaxTripNumber(truckRegistration: string): Observable<number> {
    return this.http.get<number>(`${API_URL}/completed/truck/${truckRegistration}/maxtrip`);
  }
  getTripsPerDriver(date?: string, startDate?: string, endDate?: string): Observable<any[]> {
    let url = `${API_URL}/completed/driver/trips`;
    const params: string[] = [];
    if (date) params.push(`date=${date}`);
    if (startDate) params.push(`startDate=${startDate}`);
    if (endDate) params.push(`endDate=${endDate}`);
    if (params.length > 0) url += '?' + params.join('&');
    return this.http.get<any[]>(url);
  }
  getAllocatedByDate(date: string): Observable<any[]> {
    return this.http.get<any[]>(`${API_URL}/allocated/date/${date}`);
  }

  // Metrics
  getMetrics(date: string): Observable<any> {
    return this.http.get<any>(`${API_URL}/metrics/${date}`);
  }
  saveMetrics(metrics: any): Observable<any> {
    return this.http.post(`${API_URL}/metrics`, metrics);
  }

  // Users
  getUsers(): Observable<any[]> {
    return this.http.get<any[]>(`${API_URL}/users`);
  }
  createUser(user: any): Observable<any> {
    return this.http.post(`${API_URL}/users`, user);
  }
  updateUser(id: number, user: any): Observable<any> {
    return this.http.put(`${API_URL}/users/${id}`, user);
  }
  deleteUser(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/users/${id}`);
  }
}

