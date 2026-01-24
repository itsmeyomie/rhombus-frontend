import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { ToastService } from '../../services/toast.service';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-allocated',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './allocated.component.html',
  styleUrl: './allocated.component.css'
})
export class AllocatedComponent implements OnInit {
  allocated: any[] = [];
  filtered: any[] = [];
  sites: any[] = [];
  siteFilter = 'all';
  statusFilter = 'all';
  showModal = false;
  selectedAllocation: any = null;
  selectedSite = '';

  constructor(
    private api: ApiService,
    private toast: ToastService
  ) {}

  async ngOnInit() {
    await this.loadData();
  }

  async loadData() {
    try {
      const [allocated, sites] = await Promise.all([
        firstValueFrom(this.api.getAllocated()),
        firstValueFrom(this.api.getSites())
      ]);
      this.allocated = allocated;
      this.sites = sites;
      this.applyFilters();
    } catch (error) {
      this.toast.show('Error loading data', 'error');
    }
  }

  applyFilters() {
    this.filtered = this.allocated.filter(a => {
      const siteMatch = this.siteFilter === 'all' || a.siteName === this.siteFilter;
      const statusMatch = this.statusFilter === 'all' || a.status === this.statusFilter;
      return siteMatch && statusMatch;
    });
  }

  clearFilters() {
    this.siteFilter = 'all';
    this.statusFilter = 'all';
    this.applyFilters();
  }

  openEditModal(allocation: any) {
    this.selectedAllocation = { ...allocation };
    this.selectedSite = allocation.siteName;
    this.showModal = true;
  }

  closeModal() {
    this.showModal = false;
    this.selectedAllocation = null;
  }

  async updateAllocation() {
    if (!this.selectedSite) {
      this.toast.show('Please select a site', 'error');
      return;
    }

    if (!this.selectedAllocation.concreteGrade) {
      this.toast.show('Please select a concrete grade', 'error');
      return;
    }

    try {
      this.selectedAllocation.siteName = this.selectedSite;
      await firstValueFrom(this.api.updateAllocation(this.selectedAllocation.id, this.selectedAllocation));
      this.toast.show('Allocation updated', 'success');
      this.closeModal();
      await this.loadData();
    } catch (error) {
      this.toast.show('Failed to update allocation', 'error');
    }
  }

  async completeAllocation(allocation: any) {
    if (!confirm(`Mark truck ${allocation.truckRegistration} as completed delivery?`)) {
      return;
    }

    try {
      // Calculate delivery time
      const allocatedTime = new Date(allocation.timeAllocated);
      const completedTime = new Date();
      const deliveryTimeMinutes = (completedTime.getTime() - allocatedTime.getTime()) / 60000;
      const deliveryTime = this.minutesToHoursMinutes(deliveryTimeMinutes);

      // Create completed job record - matching entity structure
      // Use allocationId from allocation, or generate one
      const allocationId = allocation.allocationId || `ALLOC-${allocation.id}`;
      
      // Backend will automatically calculate trip numbers based on previous trips
      // Industry practice: Trip numbers increment automatically
      const completedJob = {
        allocationId: allocationId,
        truckRegistration: allocation.truckRegistration,
        driverName: allocation.driverName,
        siteName: allocation.siteName,
        concreteAmount: allocation.concreteAmount,
        concreteGrade: allocation.concreteGrade,
        tripNumber: allocation.tripNumber || 1, // Will be recalculated by backend if needed
        timeAllocated: allocation.timeAllocated || new Date().toISOString(),
        totalProcessingTime: deliveryTime,
        turnaroundTime: allocation.turnaroundTime || '0h 0m',
        completedBy: 'system',
        notes: `Completed delivery to ${allocation.siteName} - Trip #${allocation.tripNumber || 1}`
      };

      // Create completed job and delete allocation
      await Promise.all([
        firstValueFrom(this.api.createCompletedJob(completedJob)),
        firstValueFrom(this.api.deleteAllocation(allocation.id))
      ]);

      // Update metrics
      const today = new Date().toISOString().split('T')[0];
      try {
        const existingMetrics = await firstValueFrom(this.api.getMetrics(today)).catch(() => null);
        const metrics = existingMetrics || {
          metricDate: today,
          trucksProcessed: 0,
          concreteAllocated: 0,
          totalWaitTimeMinutes: 0,
          waitTimeCount: 0
        };
        
        // Metrics are already updated when allocation was created
        // Just ensure they exist
        await firstValueFrom(this.api.saveMetrics(metrics));
      } catch (error) {
        console.error('Error updating metrics:', error);
      }

      this.toast.show(`Truck ${allocation.truckRegistration} marked as completed`, 'success');
      await this.loadData();
    } catch (error) {
      this.toast.show('Failed to complete allocation', 'error');
    }
  }

  minutesToHoursMinutes(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    return `${hours}h ${mins}m`;
  }
}
