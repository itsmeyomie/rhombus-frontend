import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { ToastService } from '../../services/toast.service';
import { AuthService } from '../../services/auth.service';
import { firstValueFrom } from 'rxjs';

@Component({
  selector: 'app-user-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './user-management.component.html',
  styleUrl: './user-management.component.css'
})
export class UserManagementComponent implements OnInit {
  users: any[] = [];
  showAddModal = false;
  showEditModal = false;
  selectedUser: any = null;
  
  // Form fields
  username = '';
  password = '';
  role = 'security';
  roles = ['admin', 'security'];

  constructor(
    private api: ApiService,
    private toast: ToastService,
    public auth: AuthService
  ) {}

  async ngOnInit() {
    await this.loadUsers();
  }

  async loadUsers() {
    try {
      this.users = await firstValueFrom(this.api.getUsers());
    } catch (error) {
      this.toast.show('Error loading users', 'error');
    }
  }

  openAddModal() {
    this.username = '';
    this.password = '';
    this.role = 'security';
    this.showAddModal = true;
  }

  openEditModal(user: any) {
    this.selectedUser = { ...user };
    this.username = user.username;
    this.password = '';
    this.role = user.role;
    this.showEditModal = true;
  }

  closeModals() {
    this.showAddModal = false;
    this.showEditModal = false;
    this.selectedUser = null;
    this.username = '';
    this.password = '';
    this.role = 'security';
  }

  async createUser() {
    if (!this.username || !this.password) {
      this.toast.show('Please fill all required fields', 'error');
      return;
    }

    if (this.password.length < 6) {
      this.toast.show('Password must be at least 6 characters', 'error');
      return;
    }

    try {
      const user = {
        username: this.username,
        passwordHash: this.password,
        role: this.role
      };
      await firstValueFrom(this.api.createUser(user));
      this.toast.show(`User "${this.username}" created successfully`, 'success');
      this.closeModals();
      await this.loadUsers();
    } catch (error: any) {
      const errorMsg = error?.error?.error || 'Failed to create user';
      this.toast.show(errorMsg, 'error');
    }
  }

  async updateUser() {
    if (!this.username || !this.selectedUser) {
      this.toast.show('Please fill all required fields', 'error');
      return;
    }

    try {
      const user = {
        id: this.selectedUser.id,
        username: this.username,
        passwordHash: this.password || this.selectedUser.passwordHash,
        role: this.role
      };
      await firstValueFrom(this.api.updateUser(this.selectedUser.id, user));
      this.toast.show(`User "${this.username}" updated successfully`, 'success');
      this.closeModals();
      await this.loadUsers();
    } catch (error) {
      this.toast.show('Failed to update user', 'error');
    }
  }

  async deleteUser(id: number, username: string) {
    if (!confirm(`Are you sure you want to delete user "${username}"?`)) {
      return;
    }

    try {
      await firstValueFrom(this.api.deleteUser(id));
      this.toast.show('User deleted successfully', 'success');
      await this.loadUsers();
    } catch (error) {
      this.toast.show('Failed to delete user', 'error');
    }
  }

  getRoleBadgeClass(role: string): string {
    return role === 'admin' ? 'badge danger' : 'badge info';
  }
}
