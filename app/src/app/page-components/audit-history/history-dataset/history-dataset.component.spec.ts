import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HistoryDatasetComponent } from './history-dataset.component';

describe('HistoryDatasetComponent', () => {
  let component: HistoryDatasetComponent;
  let fixture: ComponentFixture<HistoryDatasetComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HistoryDatasetComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HistoryDatasetComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
