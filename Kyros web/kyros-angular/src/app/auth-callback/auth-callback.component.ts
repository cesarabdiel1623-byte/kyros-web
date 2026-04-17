import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-auth-callback',
  standalone: true,
  imports: [CommonModule],
  template: `<div style="background:#000;height:100vh;"></div>`
})
export class AuthCallbackComponent implements OnInit {

  constructor(private router: Router, private auth: AuthService) {}

  async ngOnInit() {
    // Supabase processes the #access_token hash automatically when this page loads.
    // Wait briefly for it to establish the session, then go to /splash like email login does.
    let attempts = 0;
    const maxAttempts = 25; // 25 x 200ms = 5 seconds max

    const checkSession = async () => {
      const { data } = await this.auth.client.auth.getSession();

      if (data.session) {
        // Session confirmed — go to splash (which plays the video then redirects)
        this.router.navigate(['/splash'], { replaceUrl: true });
        return;
      }

      attempts++;
      if (attempts < maxAttempts) {
        setTimeout(checkSession, 200);
      } else {
        // Timeout — send to login
        this.router.navigate(['/login'], { replaceUrl: true });
      }
    };

    // Small initial delay to let Supabase parse the URL hash fragment
    setTimeout(checkSession, 300);
  }
}
