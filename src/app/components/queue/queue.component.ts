import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-queue',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './queue.component.html',
  styleUrl: './queue.component.css'
})
export class QueueComponent implements OnInit, OnDestroy {
  queue: any[] = [];
  trucks: any[] = [];
  drivers: any[] = [];
  sites: any[] = [];
  selectedTruck = '';
  selectedDriver = '';
  capacity = 0;
  loading = false;
  private refreshInterval: any;
  
  // Allocation modal
  showAllocateModal = false;
  selectedQueueItem: any = null;
  allocateSite = '';
  allocateAmount = 0;
  allocateGrade = 'C25';
  concreteGrades = ['C15', 'C20', 'C25', 'C30', 'C35', 'C40', 'C45'];

  constructor(
    private api: ApiService,
    private toast: ToastService,
    public auth: AuthService
  ) {}

  async ngOnInit() {
    await this.loadData();
    // Refresh queue data every minute to update turnaround times
    this.refreshInterval = setInterval(() => {
      this.loadData();
    }, 60000);
  }

  ngOnDestroy() {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }
  }

  async loadData() {
    try {
      const [queue, trucks, drivers, sites] = await Promise.all([
        firstValueFrom(this.api.getQueue()),
        firstValueFrom(this.api.getTrucks()),
        firstValueFrom(this.api.getDrivers()),
        firstValueFrom(this.api.getSites())
      ]);
      this.queue = queue;
      this.trucks = trucks;
      this.drivers = drivers;
      this.sites = sites;
    } catch (error) {
      this.toast.show('Error loading data', 'error');
    }
  }

  async addToQueue() {
    if (!this.selectedTruck || !this.selectedDriver || !this.capacity) {
      this.toast.show('Please fill all fields', 'error');
      return;
    }

    const isInQueue = this.queue.some(q => 
      q.truckRegistration === this.selectedTruck.toUpperCase()
    );
    if (isInQueue) {
      this.toast.show('Truck is already in queue', 'error');
      return;
    }

    this.loading = true;
    try {
      // Get the next trip number for this truck (industry practice)
      let nextTripNumber = 1;
      try {
        const maxTrip = await firstValueFrom(this.api.getMaxTripNumber(this.selectedTruck.toUpperCase()));
        nextTripNumber = (maxTrip || 0) + 1;
      } catch (error) {
        // If no previous trips, start at 1
        console.log('No previous trips found, starting at trip 1');
      }

      const queueItem = {
        truckRegistration: this.selectedTruck,
        driverName: this.selectedDriver,
        capacity: this.capacity,
        currentTripNumber: nextTripNumber,
        turnaroundTime: '0h 0m'
      };
      await firstValueFrom(this.api.addToQueue(queueItem));
      this.toast.show(`Truck added to queue (Trip #${nextTripNumber})`, 'success');
      this.selectedTruck = '';
      this.selectedDriver = '';
      this.capacity = 0;
      await this.loadData();
    } catch (error) {
      this.toast.show('Failed to add truck to queue', 'error');
    } finally {
      this.loading = false;
    }
  }

  openAllocateModal(queueItem: any) {
    this.selectedQueueItem = queueItem;
    this.allocateSite = '';
    this.allocateAmount = queueItem.capacity || 0;
    this.allocateGrade = 'C25';
    this.showAllocateModal = true;
  }

  closeAllocateModal() {
    this.showAllocateModal = false;
    this.selectedQueueItem = null;
    this.allocateSite = '';
    this.allocateAmount = 0;
    this.allocateGrade = 'C25';
  }

  async allocateTruck() {
    if (!this.allocateSite || !this.allocateAmount || !this.allocateGrade) {
      this.toast.show('Please fill all allocation fields', 'error');
      return;
    }

    if (!this.selectedQueueItem) {
      this.toast.show('No truck selected', 'error');
      return;
    }

    this.loading = true;
    try {
      // Calculate wait time
      const waitTimeMinutes = (new Date().getTime() - new Date(this.selectedQueueItem.timeInQueue).getTime()) / 60000;
      const waitTime = this.minutesToHoursMinutes(waitTimeMinutes);

      // Get the next trip number for this truck (industry practice: increment from last completed trip)
      let nextTripNumber = 1;
      try {
        const maxTrip = await firstValueFrom(this.api.getMaxTripNumber(this.selectedQueueItem.truckRegistration));
        nextTripNumber = (maxTrip || 0) + 1;
      } catch (error) {
        // If no previous trips, start at 1
        console.log('No previous trips found, starting at trip 1');
      }

      // Generate allocation ID
      const allocationId = `ALLOC-${Date.now()}-${this.selectedQueueItem.truckRegistration}`;

      // Create allocation
      const allocation = {
        allocationId: allocationId,
        truckRegistration: this.selectedQueueItem.truckRegistration,
        driverName: this.selectedQueueItem.driverName,
        siteName: this.allocateSite,
        concreteAmount: this.allocateAmount,
        concreteGrade: this.allocateGrade,
        tripNumber: nextTripNumber,
        waitTime: waitTime,
        turnaroundTime: this.selectedQueueItem.turnaroundTime || '0h 0m',
        status: 'allocated'
      };

      // Create allocation and remove from queue
      await Promise.all([
        firstValueFrom(this.api.createAllocation(allocation)),
        firstValueFrom(this.api.removeFromQueue(this.selectedQueueItem.truckRegistration))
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
        
        metrics.trucksProcessed = (metrics.trucksProcessed || 0) + 1;
        metrics.concreteAllocated = (metrics.concreteAllocated || 0) + this.allocateAmount;
        metrics.totalWaitTimeMinutes = (metrics.totalWaitTimeMinutes || 0) + waitTimeMinutes;
        metrics.waitTimeCount = (metrics.waitTimeCount || 0) + 1;
        
        await firstValueFrom(this.api.saveMetrics(metrics));
      } catch (error) {
        console.error('Error updating metrics:', error);
      }

      this.toast.show(`Truck ${this.selectedQueueItem.truckRegistration} allocated to ${this.allocateSite}`, 'success');
      this.closeAllocateModal();
      await this.loadData();
    } catch (error) {
      this.toast.show('Failed to allocate truck', 'error');
    } finally {
      this.loading = false;
    }
  }

  async removeFromQueue(truckReg: string) {
    if (!confirm('Are you sure you want to remove this truck from the queue?')) {
      return;
    }

    try {
      await firstValueFrom(this.api.removeFromQueue(truckReg));
      this.toast.show('Truck removed from queue', 'success');
      await this.loadData();
    } catch (error) {
      this.toast.show('Failed to remove truck', 'error');
    }
  }

  getWaitTime(timeInQueue: string): string {
    const minutes = Math.floor((new Date().getTime() - new Date(timeInQueue).getTime()) / 60000);
    return this.minutesToHoursMinutes(minutes);
  }

  minutesToHoursMinutes(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    return `${hours}h ${mins}m`;
  }
}
