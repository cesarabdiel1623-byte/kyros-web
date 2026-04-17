import { Component, Input, Output, EventEmitter, ChangeDetectorRef } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { AuthService } from '../../../auth.service';

@Component({
  selector: 'app-appointment-details-modal',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './appointment-details-modal.component.html',
  styleUrl: './appointment-details-modal.component.css',
  providers: [DatePipe]
})
export class AppointmentDetailsModalComponent {
    @Input() appointment: any = null;
    @Input() isVisible: boolean = false;
    
    @Output() close = new EventEmitter<void>();
    @Output() statusChanged = new EventEmitter<void>();

    showCancelConfirm = false;
    isUpdatingStatus = false;

    constructor(
        private authService: AuthService, 
        private datePipe: DatePipe, 
        private cdr: ChangeDetectorRef
    ) {}

    closeModal() {
        if (this.isUpdatingStatus) return;
        this.showCancelConfirm = false;
        this.close.emit();
    }

    initiateCancel() {
        this.showCancelConfirm = true;
    }

    cancelConfirmation() {
        this.showCancelConfirm = false;
    }

    async confirmCancel() {
        if (!this.appointment || this.isUpdatingStatus) return;

        try {
            this.isUpdatingStatus = true;
            this.cdr.detectChanges();

            const { error } = await this.authService.client
                .from('appointments')
                .update({ status: 'cancelled' })
                .eq('id', this.appointment.id);

            if (error) throw error;

            this.isUpdatingStatus = false;
            this.showCancelConfirm = false;
            this.statusChanged.emit();
            this.closeModal();
            
        } catch (e) {
            console.error('Error cancelling appointment:', e);
            alert('No se pudo cancelar la cita. Inténtalo de nuevo.');
        } finally {
            this.isUpdatingStatus = false;
            this.cdr.detectChanges();
        }
    }

    isCancelable(status: string): boolean {
        if (!status) return false;
        const s = status.toLowerCase();
        return s === 'pending' || s === 'confirmed' || s === 'pendiente' || s === 'confirmada';
    }

    formatTime(isoString: string): string {
        const date = new Date(isoString);
        return this.datePipe.transform(date, 'HH:mm') || '';
    }
}
