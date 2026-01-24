import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {
  trucksProcessed = 0;
  concreteAllocated = 0;
  avgWaitTime = '0h 0m';
  queueLength = 0;
  totalTripsToday = 0;
  activeTrucks = 0;
  avgTripsPerTruck = 0;
  currentDate = '';

  constructor(
    private api: ApiService,
    public auth: AuthService
  ) {}

  async ngOnInit() {
    this.currentDate = new Date().toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
    await this.loadData();
  }

  async loadData() {
    try {
      const today = new Date().toISOString().split('T')[0];
      // Load only today's data (daily scope by default)
      const [queue, allocatedToday, completedToday, metrics] = await Promise.all([
        firstValueFrom(this.api.getQueue()),
        firstValueFrom(this.api.getAllocatedByDate(today)).catch(() => []),
        firstValueFrom(this.api.getCompletedByDate(today)).catch(() => []),
        firstValueFrom(this.api.getMetrics(today)).catch(() => null)
      ]);

      this.queueLength = queue.length;
      
      // Calculate daily metrics (not cumulative)
      this.totalTripsToday = completedToday.length;

      // Count distinct trucks for today only (not cumulative)
      const todayTruckSet = new Set([
        ...completedToday.map((j: any) => j.truckRegistration),
        ...allocatedToday.map((a: any) => a.truckRegistration)
      ]);
      this.activeTrucks = todayTruckSet.size;
      this.avgTripsPerTruck = this.activeTrucks > 0 
        ? parseFloat((this.totalTripsToday / this.activeTrucks).toFixed(1))
        : 0;

      if (metrics) {
        // Trucks Processed = distinct trucks allocated today (not trips)
        this.trucksProcessed = metrics.trucksProcessed || 0;
        this.concreteAllocated = metrics.concreteAllocated || 0;
        const avgWait = metrics.waitTimeCount > 0 
          ? metrics.totalWaitTimeMinutes / metrics.waitTimeCount
          : 0;
        this.avgWaitTime = this.minutesToHoursMinutes(avgWait);
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    }
  }

  minutesToHoursMinutes(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    return `${hours}h ${mins}m`;
  }
}
