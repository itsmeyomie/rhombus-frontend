import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from './api.service';
import { ToastService } from './toast.service';
import { firstValueFrom } from 'rxjs';

export interface CurrentUser {
  id: number;
  username: string;
  role: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private currentUser: CurrentUser | null = null;
  private readonly STORAGE_KEY = 'currentUser';

  constructor(
    private api: ApiService,
    private router: Router,
    private toast: ToastService
  ) {
    this.loadUserFromStorage();
  }

  private loadUserFromStorage(): void {
    const savedUser = localStorage.getItem(this.STORAGE_KEY);
    if (savedUser) {
      this.currentUser = JSON.parse(savedUser);
    }
  }

  async login(username: string, password: string): Promise<boolean> {
    try {
      const response: any = await firstValueFrom(this.api.login(username, password));
      if (response.success) {
        this.currentUser = response.user;
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.currentUser));
        this.toast.show(`Welcome back, ${username}!`, 'success');
        return true;
      } else {
        this.toast.show('Invalid credentials', 'error');
        return false;
      }
    } catch (error) {
      this.toast.show('Login failed', 'error');
      return false;
    }
  }

  logout(): void {
    this.currentUser = null;
    localStorage.removeItem(this.STORAGE_KEY);
    this.router.navigate(['/login']);
    this.toast.show('Logged out successfully', 'info');
  }

  getCurrentUser(): CurrentUser | null {
    return this.currentUser;
  }

  isAuthenticated(): boolean {
    return this.currentUser !== null;
  }

  isAdmin(): boolean {
    return this.currentUser?.role === 'admin';
  }
}
