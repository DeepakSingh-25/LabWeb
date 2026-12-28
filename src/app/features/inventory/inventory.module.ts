import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { ExpiryComponent } from './expiry.component';
import { InventoryItemsComponent } from './items.component';
import { PurchaseOrdersComponent } from './purchase-orders.component';
import { StockComponent } from './stock.component';
import { SuppliersComponent } from './suppliers.component';

@NgModule({
  declarations: [ExpiryComponent, InventoryItemsComponent, PurchaseOrdersComponent, StockComponent, SuppliersComponent],
  imports: [
    SharedModule,
    RouterModule.forChild([
      { path: 'items', component: InventoryItemsComponent },
      { path: 'suppliers', component: SuppliersComponent },
      { path: 'stock', component: StockComponent },
      { path: 'purchase-orders', component: PurchaseOrdersComponent },
      { path: 'expiry', component: ExpiryComponent }
    ])
  ]
})
export class InventoryModule {}
