import { Component, OnInit, ChangeDetectorRef, ElementRef, ViewChild, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../auth.service';
import { Subscription } from 'rxjs';
import { Router } from '@angular/router';

interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
}

@Component({
    selector: 'app-ai-chat',
    standalone: true,
    imports: [CommonModule, FormsModule],
    templateUrl: './ai-chat.component.html',
    styleUrl: './ai-chat.component.scss',
})
export class AiChatComponent implements OnInit, OnDestroy {
    isOpen = false;
    isAvailable = false;
    isLoading = false;
    messages: ChatMessage[] = [];
    userMessage = '';
    
    private authSub: Subscription | undefined;

    @ViewChild('messagesContainer') messagesContainer!: ElementRef;

    constructor(
        private authService: AuthService,
        private cdr: ChangeDetectorRef,
        private router: Router
    ) { }

    ngOnInit() {
        this.authSub = this.authService.currentUser$.subscribe(async user => {
            if (user) {
                await this.checkAiAvailability(user.id);
            } else {
                this.isAvailable = false;
            }
        });
    }

    ngOnDestroy() {
        if (this.authSub) this.authSub.unsubscribe();
    }

    private async checkAiAvailability(userId: string) {
        try {
            const { data } = await this.authService.client
                .from('subscriptions')
                .select('plans(code)')
                .eq('user_id', userId)
                .single();

            const code = (data as any)?.plans?.code;
            // The Plan Avanzado is denoted by 'regular'
            this.isAvailable = (code === 'regular' || code === 'pro');
            this.cdr.detectChanges();
        } catch (e) {
            this.isAvailable = false;
        }
    }

    get isRouteAllowed(): boolean {
        const url = this.router.url;
        return !url.includes('/management/branches') && 
               !url.includes('/management/services') && 
               !url.includes('/management/employees');
    }

    toggleChat() {
        this.isOpen = !this.isOpen;
        if (this.isOpen && this.messages.length === 0) {
            this.messages.push({
                role: 'assistant',
                content: 'Hola! Soy tu asistente IA de Kyros. Te ayudaré a analizar tu negocio usando datos en tiempo real.\n\nPuedes solicitarme cosas como:\n- ¿Cuánto he ganado este mes?\n- Reporte de ganancias de hoy\n- ¿Cuál es el empleado más productivo?\n- Estado de las citas para mañana',
                timestamp: new Date()
            });
        }
    }

    async sendMessage() {
        if (!this.userMessage.trim() || this.isLoading) return;

        const message = this.userMessage.trim();
        this.userMessage = '';

        // Add user message
        this.messages.push({
            role: 'user',
            content: message,
            timestamp: new Date()
        });

        this.isLoading = true;
        this.cdr.detectChanges();
        this.scrollToBottom();

        try {
            // Get current session for Authorization Header
            const session = await this.authService.client.auth.getSession();
            const token = session.data.session?.access_token;

            // Notice we omit user_id from body since RLS will handle it via token in backend
            const { data, error } = await this.authService.client.functions.invoke('ai-chat', {
                body: { message },
                headers: {
                    Authorization: 'Bearer ' + token
                }
            });

            if (error) {
                // Try to parse the error body for our reply
                try {
                    const errorBody = JSON.parse(error.message || '{}');
                    if (errorBody.reply) {
                        this.messages.push({ role: 'assistant', content: errorBody.reply, timestamp: new Date() });
                    } else {
                        throw error;
                    }
                } catch {
                    this.messages.push({ role: 'assistant', content: 'Hubo un error al comunicarse con la IA. Mensaje interno: ' + error.message, timestamp: new Date() });
                }
            } else if (data?.reply) {
                this.messages.push({ role: 'assistant', content: data.reply, timestamp: new Date() });
            } else {
                this.messages.push({ role: 'assistant', content: 'No pude generar una respuesta.', timestamp: new Date() });
            }
        } catch (err: any) {
            this.messages.push({
                role: 'assistant',
                content: 'Lo siento, hubo un error técnico. Intenta de nuevo. (' + err.message + ')',
                timestamp: new Date()
            });
            console.error('AI Chat Error:', err);
        }

        this.isLoading = false;
        this.cdr.detectChanges();
        this.scrollToBottom();
    }

    private scrollToBottom() {
        setTimeout(() => {
            if (this.messagesContainer) {
                const el = this.messagesContainer.nativeElement;
                el.scrollTop = el.scrollHeight;
            }
        }, 100);
    }

    onKeyDown(event: KeyboardEvent) {
        if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            this.sendMessage();
        }
    }
}
