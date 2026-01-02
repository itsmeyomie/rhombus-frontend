import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { ToastService } from '../../services/toast.service';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-registry',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './registry.component.html',
  styleUrl: './registry.component.css'
})
export class RegistryComponent implements OnInit {
  sites: any[] = [];
  trucks: any[] = [];
  drivers: any[] = [];

  // Site form
  siteName = '';
  siteLocation = '';
  siteContact = '';

  // Truck form
  truckReg = '';
  truckCapacity = 0;
  truckModel = '';

  // Driver form
  driverName = '';
  driverLicense = '';
  driverContact = '';

  constructor(
    private api: ApiService,
    private toast: ToastService
  ) {}

  async ngOnInit() {
    await this.loadData();
  }

  async loadData() {
    try {
      const [sites, trucks, drivers] = await Promise.all([
        firstValueFrom(this.api.getSites()),
        firstValueFrom(this.api.getTrucks()),
        firstValueFrom(this.api.getDrivers())
      ]);
      this.sites = sites;
      this.trucks = trucks;
      this.drivers = drivers;
    } catch (error) {
      this.toast.show('Error loading data', 'error');
    }
  }

  async registerSite() {
    if (!this.siteName || !this.siteLocation) {
      this.toast.show('Please fill required fields', 'error');
      return;
    }

    try {
      await firstValueFrom(this.api.createSite({
        name: this.siteName,
        location: this.siteLocation,
        contactPerson: this.siteContact
      }));
      this.toast.show('Site registered successfully', 'success');
      this.siteName = '';
      this.siteLocation = '';
      this.siteContact = '';
      await this.loadData();
    } catch (error) {
      this.toast.show('Failed to register site', 'error');
    }
  }

  async registerTruck() {
    if (!this.truckReg || !this.truckCapacity) {
      this.toast.show('Please fill required fields', 'error');
      return;
    }

    try {
      await firstValueFrom(this.api.createTruck({
        registrationNumber: this.truckReg,
        capacity: this.truckCapacity,
        model: this.truckModel
      }));
      this.toast.show('Truck registered successfully', 'success');
      this.truckReg = '';
      this.truckCapacity = 0;
      this.truckModel = '';
      await this.loadData();
    } catch (error) {
      this.toast.show('Failed to register truck', 'error');
    }
  }

  async registerDriver() {
    if (!this.driverName || !this.driverLicense) {
      this.toast.show('Please fill required fields', 'error');
      return;
    }

    try {
      await firstValueFrom(this.api.createDriver({
        fullName: this.driverName,
        licenseNumber: this.driverLicense,
        contactNumber: this.driverContact
      }));
      this.toast.show('Driver registered successfully', 'success');
      this.driverName = '';
      this.driverLicense = '';
      this.driverContact = '';
      await this.loadData();
    } catch (error) {
      this.toast.show('Failed to register driver', 'error');
    }
  }

  async deleteSite(id: number) {
    if (confirm('Are you sure you want to delete this site?')) {
      try {
        await firstValueFrom(this.api.deleteSite(id));
        this.toast.show('Site deleted', 'success');
        await this.loadData();
      } catch (error) {
        this.toast.show('Failed to delete site', 'error');
      }
    }
  }

  async deleteTruck(id: number) {
    if (confirm('Are you sure you want to delete this truck?')) {
      try {
        await firstValueFrom(this.api.deleteTruck(id));
        this.toast.show('Truck deleted', 'success');
        await this.loadData();
      } catch (error) {
        this.toast.show('Failed to delete truck', 'error');
      }
    }
  }

  async deleteDriver(id: number) {
    if (confirm('Are you sure you want to delete this driver?')) {
      try {
        await firstValueFrom(this.api.deleteDriver(id));
        this.toast.show('Driver deleted', 'success');
        await this.loadData();
      } catch (error) {
        this.toast.show('Failed to delete driver', 'error');
      }
    }
  }
}
