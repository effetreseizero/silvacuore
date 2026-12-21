import { TestBed } from '@angular/core/testing';

import { SendMailinglistService } from './send-mailinglist.service';

describe('SendMailinglistService', () => {
  let service: SendMailinglistService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(SendMailinglistService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
