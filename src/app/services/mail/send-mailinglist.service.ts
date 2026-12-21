import { Injectable } from '@angular/core';
import { AngularFireFunctions } from '@angular/fire/compat/functions';
import { Observable } from 'rxjs';

export interface MailPayload {
  senderName?: string;
  message: string;
}

@Injectable({
  providedIn: 'root'
})
export class SendMailinglistService {
  constructor(private functions: AngularFireFunctions) {}

  sendToMailingList(payload: MailPayload): Observable<{ success: boolean }> {
    return this.functions.httpsCallable<MailPayload, { success: boolean }>(
      'sendToMailingList'
    )(payload);
  }
}
