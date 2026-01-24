import { Component, OnInit, AfterViewInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { ToastService } from '../../services/toast.service';
import { firstValueFrom } from 'rxjs';
import { Chart, registerables } from 'chart.js';

// PDF Export
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

Chart.register(...registerables);

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.css'
})
export class ReportsComponent implements OnInit, AfterViewInit {
  @ViewChild('allocationChart') allocationChartRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('gradeChart') gradeChartRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('siteChart') siteChartRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('hourlyChart') hourlyChartRef!: ElementRef<HTMLCanvasElement>;

  metrics: any = null;
  completed: any[] = [];
  allocated: any[] = [];
  filteredCompleted: any[] = [];
  filteredAllocated: any[] = [];
  dailyActivities: any[] = [];
  tripsPerDriver: any[] = [];
  chartsInitialized = false;
  
  // Date range filters
  startDate: string = '';
  endDate: string = '';
  selectedDate: string = '';
  useDateRange: boolean = false;
  useSingleDate: boolean = false;

  private allocationChart: Chart | null = null;
  private gradeChart: Chart | null = null;
  private siteChart: Chart | null = null;
  private hourlyChart: Chart | null = null;

  constructor(
    private api: ApiService,
    private toast: ToastService
  ) {}

  async ngOnInit() {
    await this.loadData();
  }

  ngAfterViewInit() {
    // Wait a bit for view to initialize, then initialize charts if data is loaded
    setTimeout(() => {
      if (this.allocated.length > 0 || this.completed.length > 0) {
        if (!this.chartsInitialized) {
          this.initializeCharts();
        }
      }
    }, 500);
  }

  async loadData() {
    try {
      const today = new Date().toISOString().split('T')[0];
      const metricsDate = this.useSingleDate && this.selectedDate ? this.selectedDate : today;
      
      let completedPromise, allocatedPromise;
      
      if (this.useSingleDate && this.selectedDate) {
        // Load data for single date
        completedPromise = firstValueFrom(this.api.getCompletedByDate(this.selectedDate)).catch(() => []);
        allocatedPromise = firstValueFrom(this.api.getAllocatedByDateRange(this.selectedDate, this.selectedDate)).catch(() => []);
      } else if (this.useDateRange && this.startDate && this.endDate) {
        // Load data for date range
        completedPromise = firstValueFrom(this.api.getCompletedByDateRange(this.startDate, this.endDate)).catch(() => []);
        allocatedPromise = firstValueFrom(this.api.getAllocatedByDateRange(this.startDate, this.endDate)).catch(() => []);
      } else {
        // Load all data
        completedPromise = firstValueFrom(this.api.getCompleted()).catch(() => []);
        allocatedPromise = firstValueFrom(this.api.getAllocated()).catch(() => []);
      }
      
      const [metrics, completed, allocated] = await Promise.all([
        firstValueFrom(this.api.getMetrics(metricsDate)).catch(() => null),
        completedPromise,
        allocatedPromise
      ]);
      
      this.metrics = metrics;
      this.completed = completed;
      this.allocated = allocated;
      this.filteredCompleted = completed;
      this.filteredAllocated = allocated;
      
      // Prepare daily activities if single date is selected
      if (this.useSingleDate && this.selectedDate) {
        this.prepareDailyActivities();
      } else {
        this.dailyActivities = [];
      }
      
      // Load trips per driver data
      await this.loadTripsPerDriver();
      
      // Initialize charts if not already done, or update if they exist
      setTimeout(() => {
        if (!this.chartsInitialized) {
          this.initializeCharts();
        } else {
          this.updateCharts();
        }
      }, 300);
    } catch (error) {
      this.toast.show('Error loading report data', 'error');
    }
  }
  
  onDateFilterChange() {
    // Auto-apply filter when dates change
    if (this.useSingleDate && this.selectedDate) {
      this.loadData();
    } else if (this.useDateRange && this.startDate && this.endDate) {
      if (new Date(this.startDate) > new Date(this.endDate)) {
        this.toast.show('Start date must be before end date', 'error');
        return;
      }
      this.loadData();
    }
  }

  applyDateFilter() {
    if (this.useSingleDate && this.selectedDate) {
      this.loadData();
    } else if (this.useDateRange && this.startDate && this.endDate) {
      if (new Date(this.startDate) > new Date(this.endDate)) {
        this.toast.show('Start date must be before end date', 'error');
        return;
      }
      this.loadData();
    } else {
      this.toast.show('Please select a date or date range', 'error');
    }
  }
  
  clearDateFilter() {
    this.useSingleDate = false;
    this.useDateRange = false;
    this.selectedDate = '';
    this.startDate = '';
    this.endDate = '';
    this.dailyActivities = [];
    this.loadData();
  }
  
  setToday() {
    this.useSingleDate = true;
    this.useDateRange = false;
    this.selectedDate = new Date().toISOString().split('T')[0];
    this.loadData();
  }
  
  setLast7Days() {
    this.useDateRange = true;
    this.useSingleDate = false;
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 6);
    this.endDate = end.toISOString().split('T')[0];
    this.startDate = start.toISOString().split('T')[0];
    this.loadData();
  }
  
  setLast30Days() {
    this.useDateRange = true;
    this.useSingleDate = false;
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 29);
    this.endDate = end.toISOString().split('T')[0];
    this.startDate = start.toISOString().split('T')[0];
    this.loadData();
  }

  initializeCharts() {
    if (this.chartsInitialized) return;
    
    this.createAllocationChart();
    this.createGradeChart();
    this.createSiteChart();
    this.createHourlyChart();
    this.chartsInitialized = true;
  }

  createAllocationChart() {
    if (!this.allocationChartRef?.nativeElement) return;
    
    // Destroy existing chart if it exists
    if (this.allocationChart) {
      this.allocationChart.destroy();
      this.allocationChart = null;
    }
    
    const ctx = this.allocationChartRef.nativeElement.getContext('2d');
    if (!ctx) return;

    const data = this.getDailyAllocationData();
    
    this.allocationChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: data.labels,
        datasets: [{
          label: 'Number of Trucks',
          data: data.values,
          borderColor: 'rgb(44, 90, 160)',
          backgroundColor: 'rgba(44, 90, 160, 0.1)',
          tension: 0.4,
          fill: true
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            position: 'top'
          },
          title: {
            display: false
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              stepSize: 1
            }
          }
        }
      }
    });
  }

  createGradeChart() {
    if (!this.gradeChartRef?.nativeElement) {
      console.warn('Grade chart canvas not found');
      return;
    }
    
    // Destroy existing chart if it exists
    if (this.gradeChart) {
      this.gradeChart.destroy();
      this.gradeChart = null;
    }
    
    const canvas = this.gradeChartRef.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      console.warn('Could not get 2d context for grade chart');
      return;
    }

    // Ensure canvas has dimensions
    if (canvas.width === 0 || canvas.height === 0) {
      const container = canvas.parentElement;
      if (container) {
        canvas.width = container.clientWidth || 400;
        canvas.height = container.clientHeight || 300;
      }
    }

    const data = this.getGradeDistributionData();
    
    // Handle empty data
    if (data.labels.length === 0 || data.values.length === 0) {
      data.labels = ['No Data'];
      data.values = [1];
    }
    
    const colors = [
      'rgba(44, 90, 160, 0.8)',
      'rgba(16, 185, 129, 0.8)',
      'rgba(245, 158, 11, 0.8)',
      'rgba(239, 68, 68, 0.8)',
      'rgba(59, 130, 246, 0.8)',
      'rgba(139, 92, 246, 0.8)',
      'rgba(236, 72, 153, 0.8)',
      'rgba(34, 197, 94, 0.8)',
      'rgba(168, 85, 247, 0.8)',
      'rgba(251, 146, 60, 0.8)'
    ];
    
    // Generate colors for all labels
    const backgroundColor = data.labels.map((_, index) => {
      return colors[index % colors.length];
    });
    
    try {
      this.gradeChart = new Chart(ctx, {
        type: 'pie',
        data: {
          labels: data.labels,
          datasets: [{
            data: data.values,
            backgroundColor: backgroundColor,
            borderWidth: 2,
            borderColor: '#fff'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              display: true,
              position: 'right'
            },
            tooltip: {
              callbacks: {
                label: function(context: any) {
                  const label = context.label || '';
                  const value = context.parsed || 0;
                  const total = context.dataset.data.reduce((a: number, b: number) => a + b, 0);
                  const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                  return `${label}: ${value} (${percentage}%)`;
                }
              }
            }
          }
        }
      });
      console.log('Grade chart created successfully', { labels: data.labels, values: data.values });
    } catch (error) {
      console.error('Error creating grade chart:', error);
    }
  }

  createSiteChart() {
    if (!this.siteChartRef?.nativeElement) return;
    
    // Destroy existing chart if it exists
    if (this.siteChart) {
      this.siteChart.destroy();
      this.siteChart = null;
    }
    
    const ctx = this.siteChartRef.nativeElement.getContext('2d');
    if (!ctx) return;

    const data = this.getSitePerformanceData();
    
    this.siteChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: data.labels,
        datasets: [{
          label: 'Trucks Allocated',
          data: data.values,
          backgroundColor: 'rgba(44, 90, 160, 0.8)',
          borderColor: 'rgb(44, 90, 160)',
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            position: 'top'
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              stepSize: 1
            }
          }
        }
      }
    });
  }

  createHourlyChart() {
    if (!this.hourlyChartRef?.nativeElement) return;
    
    // Destroy existing chart if it exists
    if (this.hourlyChart) {
      this.hourlyChart.destroy();
      this.hourlyChart = null;
    }
    
    const ctx = this.hourlyChartRef.nativeElement.getContext('2d');
    if (!ctx) return;

    const data = this.getHourlyPatternData();
    
    this.hourlyChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: data.labels,
        datasets: [{
          label: 'Allocations',
          data: data.values,
          backgroundColor: 'rgba(16, 185, 129, 0.8)',
          borderColor: 'rgb(16, 185, 129)',
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            display: true,
            position: 'top'
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              stepSize: 1
            }
          }
        }
      }
    });
  }

  getDailyAllocationData() {
    const labels: string[] = [];
    const values: number[] = [];
    
    let startDate: Date, endDate: Date;
    
    if (this.useSingleDate && this.selectedDate) {
      // Single date - show hourly breakdown
      const date = new Date(this.selectedDate);
      for (let i = 0; i < 24; i++) {
        labels.push(`${i.toString().padStart(2, '0')}:00`);
        const count = this.allocated.filter(a => {
          if (!a.timeAllocated) return false;
          const allocDate = new Date(a.timeAllocated);
          return allocDate.getDate() === date.getDate() && 
                 allocDate.getMonth() === date.getMonth() &&
                 allocDate.getFullYear() === date.getFullYear() &&
                 allocDate.getHours() === i;
        }).length;
        values.push(count);
      }
      return { labels, values };
    } else if (this.useDateRange && this.startDate && this.endDate) {
      startDate = new Date(this.startDate);
      endDate = new Date(this.endDate);
    } else {
      // Default: last 7 days
      endDate = new Date();
      startDate = new Date();
      startDate.setDate(startDate.getDate() - 6);
    }
    
    // Calculate days difference
    const daysDiff = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    const daysToShow = Math.min(daysDiff + 1, 30); // Max 30 days
    
    for (let i = 0; i < daysToShow; i++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + i);
      const dateStr = date.toISOString().split('T')[0];
      const dayLabel = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
      
      labels.push(dayLabel);
      
      // Count allocations for this date
      const count = this.filteredAllocated.filter(a => {
        if (!a.timeAllocated) return false;
        const allocDate = new Date(a.timeAllocated).toISOString().split('T')[0];
        return allocDate === dateStr;
      }).length;
      
      values.push(count);
    }
    
    return { labels, values };
  }

  getGradeDistributionData() {
    const gradeCounts: { [key: string]: number } = {};
    
    // Use allocated data (which includes filtered data)
    const dataSource = this.filteredAllocated.length > 0 ? this.filteredAllocated : this.allocated;
    
    dataSource.forEach(a => {
      if (a && a.concreteGrade) {
        const grade = a.concreteGrade || 'Unknown';
        gradeCounts[grade] = (gradeCounts[grade] || 0) + 1;
      }
    });
    
    const labels = Object.keys(gradeCounts);
    const values = Object.values(gradeCounts);
    
    return { labels, values };
  }

  getSitePerformanceData() {
    const siteCounts: { [key: string]: number } = {};
    
    this.filteredAllocated.forEach(a => {
      const site = a.siteName || 'Unknown';
      siteCounts[site] = (siteCounts[site] || 0) + 1;
    });
    
    // Sort by count descending and take top 10
    const sorted = Object.entries(siteCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
    
    const labels = sorted.map(s => s[0]);
    const values = sorted.map(s => s[1]);
    
    return { labels, values };
  }

  getHourlyPatternData() {
    const hourlyCounts: { [key: number]: number } = {};
    
    // Initialize all hours to 0
    for (let i = 0; i < 24; i++) {
      hourlyCounts[i] = 0;
    }
    
    this.filteredAllocated.forEach(a => {
      if (a.timeAllocated) {
        const hour = new Date(a.timeAllocated).getHours();
        hourlyCounts[hour] = (hourlyCounts[hour] || 0) + 1;
      }
    });
    
    const labels = Array.from({ length: 24 }, (_, i) => {
      const hour = i.toString().padStart(2, '0');
      return `${hour}:00`;
    });
    
    const values = Array.from({ length: 24 }, (_, i) => hourlyCounts[i] || 0);
    
    return { labels, values };
  }

  updateCharts() {
    if (!this.chartsInitialized) return;
    
    // Update allocation chart
    if (this.allocationChart) {
      const data = this.getDailyAllocationData();
      this.allocationChart.data.labels = data.labels;
      this.allocationChart.data.datasets[0].data = data.values;
      this.allocationChart.update();
    }
    
    // Update grade chart
    if (this.gradeChart) {
      const data = this.getGradeDistributionData();
      
      // Handle empty data
      if (data.labels.length === 0 || data.values.length === 0) {
        data.labels = ['No Data'];
        data.values = [1];
      }
      
      const colors = [
        'rgba(44, 90, 160, 0.8)',
        'rgba(16, 185, 129, 0.8)',
        'rgba(245, 158, 11, 0.8)',
        'rgba(239, 68, 68, 0.8)',
        'rgba(59, 130, 246, 0.8)',
        'rgba(139, 92, 246, 0.8)',
        'rgba(236, 72, 153, 0.8)',
        'rgba(34, 197, 94, 0.8)',
        'rgba(168, 85, 247, 0.8)',
        'rgba(251, 146, 60, 0.8)'
      ];
      
      const backgroundColor = data.labels.map((_, index) => {
        return colors[index % colors.length];
      });
      
      this.gradeChart.data.labels = data.labels;
      this.gradeChart.data.datasets[0].data = data.values;
      this.gradeChart.data.datasets[0].backgroundColor = backgroundColor;
      this.gradeChart.update();
    }
    
    // Update site chart
    if (this.siteChart) {
      const data = this.getSitePerformanceData();
      this.siteChart.data.labels = data.labels;
      this.siteChart.data.datasets[0].data = data.values;
      this.siteChart.update();
    }
    
    // Update hourly chart
    if (this.hourlyChart) {
      const data = this.getHourlyPatternData();
      this.hourlyChart.data.labels = data.labels;
      this.hourlyChart.data.datasets[0].data = data.values;
      this.hourlyChart.update();
    }
  }

  exportCSV() {
    try {
      const dateRange = this.getDateRangeLabel();
      const filename = `concrete_reports_${dateRange.replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().getTime()}.csv`;
      
      // Prepare CSV data
      let csvContent = 'Rhombus Concrete - Reports Export\n';
      csvContent += `Date Range: ${dateRange}\n`;
      csvContent += `Generated: ${new Date().toLocaleString()}\n\n`;
      
      // Metrics
      if (this.metrics) {
        csvContent += 'Performance Metrics\n';
        csvContent += `Total Trucks Processed,${this.metrics.trucksProcessed || 0}\n`;
        csvContent += `Concrete Allocated (m³),${this.metrics.concreteAllocated || 0}\n`;
        csvContent += `Average Processing Time,${this.getAvgWaitTime()}\n`;
        csvContent += `Efficiency Rate,${this.getEfficiency()}%\n\n`;
      }
      
      // Allocated Trucks Data
      csvContent += 'Allocated Trucks\n';
      csvContent += 'Truck Registration,Driver,Site,Concrete Amount (m³),Grade,Trip #,Status,Allocated Time,Wait Time\n';
      this.filteredAllocated.forEach(item => {
        const row = [
          item.truckRegistration || '',
          item.driverName || '',
          item.siteName || '',
          item.concreteAmount || 0,
          item.concreteGrade || '',
          item.tripNumber || 1,
          item.status || 'allocated',
          item.timeAllocated ? new Date(item.timeAllocated).toLocaleString() : '',
          item.waitTime || '0h 0m'
        ];
        csvContent += row.map(cell => `"${cell}"`).join(',') + '\n';
      });
      csvContent += '\n';
      
      // Completed Jobs Data
      csvContent += 'Completed Jobs\n';
      csvContent += 'Truck Registration,Driver,Site,Concrete Amount (m³),Grade,Trip #,Total Trips,Daily Trips,Completed Time,Processing Time\n';
      this.filteredCompleted.forEach(item => {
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
      csvContent += '\n';
      
      // Chart Data Summary
      csvContent += 'Chart Data Summary\n';
      
      // Daily Allocation Trend
      const allocationData = this.getDailyAllocationData();
      csvContent += 'Daily Allocation Trend\n';
      csvContent += 'Date,Number of Trucks\n';
      allocationData.labels.forEach((label, index) => {
        csvContent += `"${label}",${allocationData.values[index] || 0}\n`;
      });
      csvContent += '\n';
      
      // Grade Distribution
      const gradeData = this.getGradeDistributionData();
      csvContent += 'Concrete Grade Distribution\n';
      csvContent += 'Grade,Count\n';
      gradeData.labels.forEach((label, index) => {
        csvContent += `"${label}",${gradeData.values[index] || 0}\n`;
      });
      csvContent += '\n';
      
      // Site Performance
      const siteData = this.getSitePerformanceData();
      csvContent += 'Site Performance\n';
      csvContent += 'Site,Trucks Allocated\n';
      siteData.labels.forEach((label, index) => {
        csvContent += `"${label}",${siteData.values[index] || 0}\n`;
      });
      csvContent += '\n';
      
      // Hourly Pattern
      const hourlyData = this.getHourlyPatternData();
      csvContent += 'Hourly Allocation Pattern\n';
      csvContent += 'Hour,Allocations\n';
      hourlyData.labels.forEach((label, index) => {
        csvContent += `"${label}",${hourlyData.values[index] || 0}\n`;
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

  generatePDF() {
    try {
      const doc = new jsPDF('p', 'mm', 'a4');
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      let yPosition = 20;
      
      // Header
      doc.setFontSize(18);
      doc.setTextColor(44, 90, 160);
      doc.text('Rhombus Concrete - Reports', pageWidth / 2, yPosition, { align: 'center' });
      yPosition += 10;
      
      doc.setFontSize(12);
      doc.setTextColor(0, 0, 0);
      doc.text(`Date Range: ${this.getDateRangeLabel()}`, pageWidth / 2, yPosition, { align: 'center' });
      yPosition += 5;
      doc.text(`Generated: ${new Date().toLocaleString()}`, pageWidth / 2, yPosition, { align: 'center' });
      yPosition += 15;
      
      // Performance Metrics
      if (this.metrics) {
        doc.setFontSize(14);
        doc.setTextColor(44, 90, 160);
        doc.text('Performance Metrics', 14, yPosition);
        yPosition += 8;
        
        doc.setFontSize(10);
        doc.setTextColor(0, 0, 0);
        const metricsData = [
          ['Metric', 'Value'],
          ['Total Trucks Processed', (this.metrics.trucksProcessed || 0).toString()],
          ['Concrete Allocated', `${this.metrics.concreteAllocated || 0} m³`],
          ['Average Processing Time', this.getAvgWaitTime()],
          ['Efficiency Rate', `${this.getEfficiency()}%`]
        ];
        
        autoTable(doc, {
          startY: yPosition,
          head: [metricsData[0]],
          body: metricsData.slice(1),
          theme: 'striped',
          headStyles: { fillColor: [44, 90, 160] },
          margin: { left: 14, right: 14 }
        });
        
        yPosition = (doc as any).lastAutoTable.finalY + 10;
      }
      
      // Check if we need a new page
      if (yPosition > pageHeight - 60) {
        doc.addPage();
        yPosition = 20;
      }
      
      // Chart Data Tables
      doc.setFontSize(14);
      doc.setTextColor(44, 90, 160);
      doc.text('Daily Allocation Trend', 14, yPosition);
      yPosition += 8;
      
      const allocationData = this.getDailyAllocationData();
      const allocationTableData = allocationData.labels.map((label, index) => [
        label,
        (allocationData.values[index] || 0).toString()
      ]);
      
      autoTable(doc, {
        startY: yPosition,
        head: [['Date', 'Number of Trucks']],
        body: allocationTableData,
        theme: 'striped',
        headStyles: { fillColor: [44, 90, 160] },
        margin: { left: 14, right: 14 }
      });
      
      yPosition = (doc as any).lastAutoTable.finalY + 15;
      
      // Check if we need a new page
      if (yPosition > pageHeight - 60) {
        doc.addPage();
        yPosition = 20;
      }
      
      // Grade Distribution
      doc.setFontSize(14);
      doc.setTextColor(44, 90, 160);
      doc.text('Concrete Grade Distribution', 14, yPosition);
      yPosition += 8;
      
      const gradeData = this.getGradeDistributionData();
      const gradeTableData = gradeData.labels.map((label, index) => [
        label,
        (gradeData.values[index] || 0).toString()
      ]);
      
      autoTable(doc, {
        startY: yPosition,
        head: [['Grade', 'Count']],
        body: gradeTableData,
        theme: 'striped',
        headStyles: { fillColor: [44, 90, 160] },
        margin: { left: 14, right: 14 }
      });
      
      yPosition = (doc as any).lastAutoTable.finalY + 15;
      
      // Check if we need a new page
      if (yPosition > pageHeight - 60) {
        doc.addPage();
        yPosition = 20;
      }
      
      // Site Performance
      doc.setFontSize(14);
      doc.setTextColor(44, 90, 160);
      doc.text('Site Performance', 14, yPosition);
      yPosition += 8;
      
      const siteData = this.getSitePerformanceData();
      const siteTableData = siteData.labels.map((label, index) => [
        label,
        (siteData.values[index] || 0).toString()
      ]);
      
      autoTable(doc, {
        startY: yPosition,
        head: [['Site', 'Trucks Allocated']],
        body: siteTableData,
        theme: 'striped',
        headStyles: { fillColor: [44, 90, 160] },
        margin: { left: 14, right: 14 }
      });
      
      yPosition = (doc as any).lastAutoTable.finalY + 15;
      
      // Check if we need a new page
      if (yPosition > pageHeight - 60) {
        doc.addPage();
        yPosition = 20;
      }
      
      // Hourly Pattern
      doc.setFontSize(14);
      doc.setTextColor(44, 90, 160);
      doc.text('Hourly Allocation Pattern', 14, yPosition);
      yPosition += 8;
      
      const hourlyData = this.getHourlyPatternData();
      const hourlyTableData = hourlyData.labels.map((label, index) => [
        label,
        (hourlyData.values[index] || 0).toString()
      ]);
      
      autoTable(doc, {
        startY: yPosition,
        head: [['Hour', 'Allocations']],
        body: hourlyTableData,
        theme: 'striped',
        headStyles: { fillColor: [44, 90, 160] },
        margin: { left: 14, right: 14 }
      });
      
      yPosition = (doc as any).lastAutoTable.finalY + 15;
      
      // Check if we need a new page for allocated trucks
      if (yPosition > pageHeight - 60) {
        doc.addPage();
        yPosition = 20;
      }
      
      // Allocated Trucks Table
      if (this.filteredAllocated.length > 0) {
        doc.setFontSize(14);
        doc.setTextColor(44, 90, 160);
        doc.text('Allocated Trucks', 14, yPosition);
        yPosition += 8;
        
        const allocatedTableData = this.filteredAllocated.slice(0, 20).map(item => [
          item.truckRegistration || '',
          item.driverName || '',
          item.siteName || '',
          (item.concreteAmount || 0).toString(),
          item.concreteGrade || '',
          (item.tripNumber || 1).toString(),
          item.timeAllocated ? new Date(item.timeAllocated).toLocaleString() : ''
        ]);
        
        autoTable(doc, {
          startY: yPosition,
          head: [['Truck', 'Driver', 'Site', 'Amount (m³)', 'Grade', 'Trip #', 'Allocated Time']],
          body: allocatedTableData,
          theme: 'striped',
          headStyles: { fillColor: [44, 90, 160] },
          margin: { left: 14, right: 14 },
          styles: { fontSize: 8 }
        });
        
        yPosition = (doc as any).lastAutoTable.finalY + 10;
        
        if (this.filteredAllocated.length > 20) {
          doc.setFontSize(10);
          doc.text(`... and ${this.filteredAllocated.length - 20} more records`, 14, yPosition);
          yPosition += 5;
        }
      }
      
      // Check if we need a new page for completed jobs
      if (yPosition > pageHeight - 60) {
        doc.addPage();
        yPosition = 20;
      }
      
      // Completed Jobs Table
      if (this.filteredCompleted.length > 0) {
        doc.setFontSize(14);
        doc.setTextColor(44, 90, 160);
        doc.text('Completed Jobs', 14, yPosition);
        yPosition += 8;
        
        const completedTableData = this.filteredCompleted.slice(0, 20).map(item => [
          item.truckRegistration || '',
          item.driverName || '',
          item.siteName || '',
          (item.concreteAmount || 0).toString(),
          item.concreteGrade || '',
          (item.tripNumber || 1).toString(),
          (item.totalTripCount || item.tripNumber || 1).toString(),
          item.timeCompleted ? new Date(item.timeCompleted).toLocaleString() : ''
        ]);
        
        autoTable(doc, {
          startY: yPosition,
          head: [['Truck', 'Driver', 'Site', 'Amount (m³)', 'Grade', 'Trip #', 'Total Trips', 'Completed Time']],
          body: completedTableData,
          theme: 'striped',
          headStyles: { fillColor: [44, 90, 160] },
          margin: { left: 14, right: 14 },
          styles: { fontSize: 8 }
        });
        
        yPosition = (doc as any).lastAutoTable.finalY + 10;
        
        if (this.filteredCompleted.length > 20) {
          doc.setFontSize(10);
          doc.text(`... and ${this.filteredCompleted.length - 20} more records`, 14, yPosition);
        }
      }
      
      // Footer on last page
      const totalPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(128, 128, 128);
        doc.text(
          `Page ${i} of ${totalPages} - Rhombus Concrete Management System`,
          pageWidth / 2,
          pageHeight - 10,
          { align: 'center' }
        );
      }
      
      // Save PDF
      const dateRange = this.getDateRangeLabel().replace(/[^a-zA-Z0-9]/g, '_');
      const filename = `concrete_reports_${dateRange}_${new Date().getTime()}.pdf`;
      doc.save(filename);
      
      this.toast.show('PDF generated successfully', 'success');
    } catch (error) {
      console.error('Error generating PDF:', error);
      this.toast.show('Failed to generate PDF', 'error');
    }
  }

  getDateRangeLabel(): string {
    if (this.useSingleDate && this.selectedDate) {
      return `Single Date: ${this.selectedDate}`;
    } else if (this.useDateRange && this.startDate && this.endDate) {
      return `${this.startDate} to ${this.endDate}`;
    } else {
      return 'All Data';
    }
  }

  getAvgWaitTime(): string {
    if (!this.metrics || this.metrics.waitTimeCount === 0) return '0h 0m';
    const avg = this.metrics.totalWaitTimeMinutes / this.metrics.waitTimeCount;
    const hours = Math.floor(avg / 60);
    const mins = Math.round(avg % 60);
    return `${hours}h ${mins}m`;
  }

  getEfficiency(): number {
    if (!this.metrics || this.metrics.trucksProcessed === 0) return 0;
    return Math.round((this.metrics.trucksProcessed / (this.metrics.trucksProcessed + this.allocated.length)) * 100);
  }

  async loadTripsPerDriver() {
    try {
      if (this.useSingleDate && this.selectedDate) {
        this.tripsPerDriver = await firstValueFrom(
          this.api.getTripsPerDriver(this.selectedDate)
        );
      } else if (this.useDateRange && this.startDate && this.endDate) {
        this.tripsPerDriver = await firstValueFrom(
          this.api.getTripsPerDriver(undefined, this.startDate, this.endDate)
        );
      } else {
        // Default to today
        const today = new Date().toISOString().split('T')[0];
        this.tripsPerDriver = await firstValueFrom(
          this.api.getTripsPerDriver(today)
        );
      }
    } catch (error) {
      console.error('Error loading trips per driver:', error);
      this.tripsPerDriver = [];
    }
  }

  prepareDailyActivities() {
    const activities: any[] = [];
    const selectedDateStr = this.selectedDate;
    
    // Add allocated activities
    this.allocated.forEach(alloc => {
      if (alloc.timeAllocated) {
        const allocDate = new Date(alloc.timeAllocated).toISOString().split('T')[0];
        if (allocDate === selectedDateStr) {
          activities.push({
            time: alloc.timeAllocated,
            type: 'Allocated',
            truckRegistration: alloc.truckRegistration,
            driverName: alloc.driverName,
            siteName: alloc.siteName,
            concreteGrade: alloc.concreteGrade,
            concreteAmount: alloc.concreteAmount,
            status: alloc.status || 'allocated'
          });
        }
      }
    });
    
    // Add completed activities
    this.completed.forEach(comp => {
      if (comp.timeCompleted) {
        const compDate = new Date(comp.timeCompleted).toISOString().split('T')[0];
        if (compDate === selectedDateStr) {
          activities.push({
            time: comp.timeCompleted,
            type: 'Completed',
            truckRegistration: comp.truckRegistration,
            driverName: comp.driverName,
            siteName: comp.siteName,
            concreteGrade: comp.concreteGrade,
            concreteAmount: comp.concreteAmount,
            status: 'completed'
          });
        }
      }
    });
    
    // Sort by time (most recent first)
    activities.sort((a, b) => {
      return new Date(b.time).getTime() - new Date(a.time).getTime();
    });
    
    this.dailyActivities = activities;
  }
}
