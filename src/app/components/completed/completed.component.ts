import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { ToastService } from '../../services/toast.service';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-completed',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './completed.component.html',
  styleUrl: './completed.component.css'
})
export class CompletedComponent implements OnInit {
  completed: any[] = [];
  filtered: any[] = [];
  uniqueVehicles: any[] = []; // Industry practice: Show each vehicle once with latest trip info
  sites: any[] = [];
  siteFilter = 'all';
  dateFilter = '';

  constructor(
    private api: ApiService,
    private toast: ToastService
  ) {}

  async ngOnInit() {
    await this.loadData();
  }

  async loadData() {
    try {
      const [completed, sites] = await Promise.all([
        firstValueFrom(this.api.getCompleted()),
        firstValueFrom(this.api.getSites())
      ]);
      this.completed = completed;
      this.sites = sites;
      this.applyFilters();
    } catch (error) {
      this.toast.show('Error loading data', 'error');
    }
  }

  applyFilters() {
    // First filter by site and date
    let filteredJobs = this.completed.filter(job => {
      const siteMatch = this.siteFilter === 'all' || job.siteName === this.siteFilter;
      const dateMatch = !this.dateFilter || 
        new Date(job.timeCompleted).toISOString().split('T')[0] === this.dateFilter;
      return siteMatch && dateMatch;
    });

    // Industry practice: Group by vehicle and show only the latest trip for each vehicle
    const vehicleMap = new Map<string, any>();
    
    filteredJobs.forEach(job => {
      const truckReg = job.truckRegistration;
      const existing = vehicleMap.get(truckReg);
      
      if (!existing) {
        // First time seeing this vehicle
        vehicleMap.set(truckReg, job);
      } else {
        // Compare completion times - keep the most recent
        const existingTime = new Date(existing.timeCompleted);
        const jobTime = new Date(job.timeCompleted);
        if (jobTime > existingTime) {
          vehicleMap.set(truckReg, job);
        } else if (jobTime.getTime() === existingTime.getTime()) {
          // Same time, keep the one with higher trip number
          if (job.totalTripCount > existing.totalTripCount) {
            vehicleMap.set(truckReg, job);
          }
        }
      }
    });

    // Convert map to array and sort by completion time (most recent first)
    this.uniqueVehicles = Array.from(vehicleMap.values())
      .sort((a, b) => {
        const timeA = new Date(a.timeCompleted).getTime();
        const timeB = new Date(b.timeCompleted).getTime();
        return timeB - timeA; // Descending order
      });

    // Keep filtered for backward compatibility (shows all trips)
    this.filtered = filteredJobs;
  }

  clearFilters() {
    this.siteFilter = 'all';
    this.dateFilter = '';
    this.applyFilters();
  }

  exportCSV() {
    try {
      const filename = `completed_jobs_${new Date().getTime()}.csv`;
      
      // Prepare CSV header
      let csvContent = 'Rhombus Concrete - Completed Jobs Export\n';
      csvContent += `Generated: ${new Date().toLocaleString()}\n`;
      csvContent += `Total Records: ${this.uniqueVehicles.length} vehicles (${this.filtered.length} total trips)\n\n`;
      
      // CSV data header
      csvContent += 'Truck Registration,Driver,Site,Concrete Amount (m³),Grade,Current Trip #,Total Trips,Daily Trips,Last Completed Time,Total Processing Time\n';
      
      // Add data rows
      this.uniqueVehicles.forEach(item => {
        const row = [
          item.truckRegistration || '',
          item.driverName || '',
          item.siteName || '',
          item.concreteAmount || 0,
          item.concreteGrade || '',
          item.tripNumber || 1,
          item.totalTripCount || item.tripNumber || 1,
          item.dailyTripCount || 1,
          item.timeCompleted ? new Date(item.timeCompleted).toLocaleString() : '',
          item.totalProcessingTime || '0h 0m'
        ];
        csvContent += row.map(cell => `"${cell}"`).join(',') + '\n';
      });
      
      // Create and download CSV
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', filename);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      this.toast.show('CSV exported successfully', 'success');
    } catch (error) {
      console.error('Error exporting CSV:', error);
      this.toast.show('Failed to export CSV', 'error');
    }
  }
}
