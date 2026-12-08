import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HistoryTransformationComponent } from './history-transformation.component';

describe('HistoryTransformationComponent', () => {
  let component: HistoryTransformationComponent;
  let fixture: ComponentFixture<HistoryTransformationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HistoryTransformationComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HistoryTransformationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
