sap.ui.define(
  [
    "sap/ui/core/mvc/ControllerExtension",
    "sap/ui/core/mvc/OverrideExecution",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/core/Fragment",
    "sap/m/MessageToast",
  ],
  function (
    ControllerExtension,
    OverrideExecution,
    Filter,
    FilterOperator,
    Fragment,
    MessageToast
  ) {
    "use strict";

    let _aSaleOrderTypes = [];

    return ControllerExtension.extend(
      "customer.cus.sd.salesorderv2.manage.ObjectExt",
      {
        metadata: {
          // extension can declare the public methods
          // in general methods that start with "_" are private
          methods: {
            publicMethod: {
              public: true /*default*/,
              final: false /*default*/,
              overrideExecution: OverrideExecution.Instead /*default*/,
            },
            finalPublicMethod: {
              final: true,
            },
            onMyHook: {
              public: true /*default*/,
              final: false /*default*/,
              overrideExecution: OverrideExecution.After,
            },
            couldBePrivate: {
              public: false,
            },
          },
        },

        // adding a private method, only accessible from this controller extension
        _privateMethod: function () {},

        // adding a public method, might be called from or overridden by other controller extensions as well
        publicMethod: function () {},

        // adding final public method, might be called from, but not overridden by other controller extensions as well
        finalPublicMethod: function () {},

        // adding a hook method, might be called by or overridden from other controller extensions
        // override these method does not replace the implementation, but executes after the original method
        onMyHook: function () {},

        // method public per default, but made private via metadata
        couldBePrivate: function () {},

        // this section allows to extend lifecycle hooks or override public methods of the base controller
        override: {
          /**
           * Called when a controller is instantiated and its View controls (if available) are already created.
           * Can be used to modify the View before it is displayed, to bind event handlers and do other one-time initialization.
           * @memberOf customer.cus.sd.salesorderv2.manage.ObjectExt
           */
          onInit: function () {
          },

          /**
           * Similar to onAfterRendering, but this hook is invoked before the controller's View is re-rendered
           * (NOT before the first rendering! onInit() is used for that one!).
           * @memberOf customer.cus.sd.salesorderv2.manage.ObjectExt
           */
          onBeforeRendering: function () {},

          /**
           * Called when the View has been rendered (so its HTML is part of the document). Post-rendering manipulations of the HTML could be done here.
           * This hook is the same one that SAPUI5 controls get after being rendered.
           * @memberOf customer.cus.sd.salesorderv2.manage.ObjectExt
           */
          onAfterRendering: function () {},

          /**
           * Called when the Controller is destroyed. Use this one to free resources and finalize activities.
           * @memberOf customer.cus.sd.salesorderv2.manage.ObjectExt
           */
          onExit: function () {},

          // override public method of the base controller
          basePublicMethod: function () {},
        },

        onSaleOrderPress: function (oEvent) {
          let sSalesOrder = oEvent.getSource().getText();
          let sHash = window.location.hash;

          https://devs4.acco.com/sap/bc/ui2/flp?sap-client=110&sap-language=EN#SalesOrder-manageSalesOrderV2?preferredMode=create&sap-app-origin-hint=&/SalesOrderManage(%27%27)?i-action=create

          if (sHash === `#SalesOrder-manageV2&/SalesOrderManage('')`) {
            sHash = `#SalesOrder-manageV2&/SalesOrderManage('${sSalesOrder}')`;
          } if (sHash.lastIndexOf("manageSalesOrderV2") !== -1) {
            sHash = `#SalesOrder-manageSalesOrderV2&/SalesOrderManage('${sSalesOrder}')`;
          } else {
            sHash = sHash.replace(/(?<=\(')[^']+(?='\))/, sSalesOrder);
          }

          // launch app in new window
          sap.m.URLHelper.redirect(
            window.location.origin + window.location.pathname + sHash,
            true
          );
        },

        onCustomerInfoPress: function () {
          // view instance
          const oView = this.getView();

          // Load fragment once and reuse
          if (!this._oCustomerDialog) {
            this._oCustomerDialog = Fragment.load({
              name: "customer.cus.sd.salesorderv2.manage.changes.fragments.CustomerInfoDialog",
              controller: this,
            }).then((oDialog) => {
              oView.addDependent(oDialog);
              return oDialog;
            });
          }

          // open dialog
          this._oCustomerDialog.then(async (oDialog) => {
            oDialog.open();

            const oBindingContext = oView.getBindingContext();
            const oData = oBindingContext.getObject();

            // add filters
            const aFilter = [];
            const oTable = sap.ui.getCore().byId("customer-info-table-id");
            
            // sale order date start
            var localDate = new Date(oData.SalesOrderDate);
            const oStartOfDay = new Date(Date.UTC(
              localDate.getFullYear(),
              localDate.getMonth(),
              localDate.getDate(),
              0, 0, 0, 0
            ));
            // const oStartOfDay = new Date(oData.SalesOrderDate);
            // oStartOfDay.setHours(0, 0, 0, 0); // 00:00:00.000

            // sale order date end
            const oEndOfDay = new Date(Date.UTC(
              localDate.getFullYear(),
              localDate.getMonth(),
              localDate.getDate(),
              23, 59, 59, 999
            ));
            // const oEndOfDay = new Date(oData.SalesOrderDate);
            // oEndOfDay.setHours(23, 59, 59, 999); // 23:59:59.999

            const aSalesOrderDateFilters = [
              new Filter(
                "SalesDocumentCreationDateTime",
                FilterOperator.GE,
                oStartOfDay.toISOString()
              ),
              new Filter(
                "SalesDocumentCreationDateTime",
                FilterOperator.LE,
                oEndOfDay.toISOString()
              ),
            ];
            
            aFilter.push(new Filter("SoldToParty", FilterOperator.EQ, oData.SoldToParty));
            aFilter.push(new Filter(aSalesOrderDateFilters, true));

            // SalesOrderType
            const aSalesOrderTypes = await this._loadSaleOrderTypes(oData.SalesOrganization, oData.DistributionChannel);

            aSalesOrderTypes.forEach(item => {
              aFilter.push(new Filter("SalesOrderType", FilterOperator.EQ, item.SalesOrderType));
            });

            oTable.getBinding().filter(aFilter);
          });
        },

        _loadSaleOrderTypes: function (sSalesOrg, sDisChannel) {
          return new Promise((resolve, reject) => {
            const oModel = this.base
              .getAppComponent()
              .getModel("customer.ZAPI_OTC_SALESDATA_BRF_O2");

            const aFilter = [
              new Filter("SalesOrganization", FilterOperator.EQ, sSalesOrg),
              new Filter("DistributionChannel", FilterOperator.EQ, sDisChannel),
            ];

            oModel.read("/ZI_OTC_SALESDATA_BRF", {
              filters: aFilter,
              success: (oData) => resolve(oData.results || []),
              error: (oError) => reject(oError),
            });
          });
        },

        onCustomerCloseBtnPress: function () {
          this._oCustomerDialog.then((oDialog) => {
            oDialog.close();
          });
        },
      }
    );
  }
);
