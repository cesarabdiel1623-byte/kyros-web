import { Component, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './landing.html',
  styleUrls: ['./landing.css'],
})
export class Landing {
  isMenuOpen = false;
  openFaqIndex: number | null = null;

  ngOnInit() {
    // Asegurar que la landing se vea bien (modo claro por defecto fuera del dashboard)
    document.body.classList.remove('dark-mode');
    document.documentElement.classList.remove('dark-mode');
  }

  features = [
    { icon: 'point_of_sale', title: 'Punto de venta', desc: 'Sistema eficiente para gestionar tus transacciones y cortes diarios de caja.' },
    { icon: 'calendar_month', title: 'Gestión de agenda', desc: 'Organiza y controla tu agenda de citas de forma sencilla, evitando cruces de horarios.' },
    { icon: 'card_giftcard', title: 'Programa de lealtad', desc: 'Diseña un programa de recompensas para tus clientes y premia su fidelidad.' },
    { icon: 'trending_down', title: 'Control de gastos', desc: 'Ten el control de tus gastos operativos. Registra pagos y costos fijos al instante.' },
    { icon: 'people', title: 'Gestión de clientes', desc: 'Mantén un registro detallado de tus clientes y mejora la retención con seguimiento.' },
    { icon: 'inventory_2', title: 'Gestión de inventario', desc: 'Controla y administra tu inventario de productos (pomadas, lociones) con facilidad.' },
  ];



  faqs = [
    { question: '¿Es gratuito el servicio?', answer: 'No contamos con un plan gratuito permanente, pero todas las cuentas nuevas reciben una prueba gratuita de 15 días en nuestro Plan Básico. Esto te permite experimentar todas las funciones de Kyros sin compromiso antes de elegir la suscripción que mejor se adapte a tu negocio.' },
    { question: '¿Cómo funciona la asistencia con Inteligencia Artificial?', answer: 'Nuestros bots se conectan a tu WhatsApp o Telegram y responden automáticamente a tus clientes para agendar, cancelar o reagendar citas basándose en tu calendario en tiempo real.' },
    { question: '¿Puedo manejar más de una sucursal?', answer: 'Sí, Kyros está diseñado para permitirte administrar los empleados, servicios y citas de múltiples sucursales de manera centralizada en el mismo panel.' },
    { question: '¿Qué métodos de pago aceptan?', answer: 'Aceptamos pagos con tarjeta de crédito, débito y transferencias bancarias a través de una pasarela certificada y 100% segura.' },
    { question: '¿Hay plazos forzosos o penalizaciones por cancelación?', answer: 'No tenemos contratos forzosos. Puedes cancelar o bajar tu plan en cualquier momento desde tu panel de administrador sin ningún cargo extra.' }
  ];

  scrollTo(sectionId: string) {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    this.isMenuOpen = false;
  }

  toggleMenu() {
    this.isMenuOpen = !this.isMenuOpen;
  }

  toggleFaq(index: number) {
    this.openFaqIndex = this.openFaqIndex === index ? null : index;
  }
}
