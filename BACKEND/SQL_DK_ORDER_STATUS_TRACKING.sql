USE [db_dearbasket];
GO

/* Add Dear Kitchen order status tracking columns safely. */
IF COL_LENGTH('dbo.tbl_dk_orders', 'orderplaced') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderplaced INT NULL;
IF COL_LENGTH('dbo.tbl_dk_orders', 'orderplacedby') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderplacedby VARCHAR(100) NULL;
IF COL_LENGTH('dbo.tbl_dk_orders', 'orderplacedtime') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderplacedtime DATETIME NULL;

IF COL_LENGTH('dbo.tbl_dk_orders', 'orderaccepted') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderaccepted INT NULL;
IF COL_LENGTH('dbo.tbl_dk_orders', 'orderacceptedby') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderacceptedby VARCHAR(100) NULL;
IF COL_LENGTH('dbo.tbl_dk_orders', 'orderacceptedtime') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderacceptedtime DATETIME NULL;

IF COL_LENGTH('dbo.tbl_dk_orders', 'orderpreparing') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderpreparing INT NULL;
IF COL_LENGTH('dbo.tbl_dk_orders', 'orderpreparingby') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderpreparingby VARCHAR(100) NULL;
IF COL_LENGTH('dbo.tbl_dk_orders', 'orderpreparingtime') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderpreparingtime DATETIME NULL;

IF COL_LENGTH('dbo.tbl_dk_orders', 'orderready') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderready INT NULL;
IF COL_LENGTH('dbo.tbl_dk_orders', 'orderreadyby') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderreadyby VARCHAR(100) NULL;
IF COL_LENGTH('dbo.tbl_dk_orders', 'orderreadytime') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderreadytime DATETIME NULL;

IF COL_LENGTH('dbo.tbl_dk_orders', 'orderassigned') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderassigned INT NULL;
IF COL_LENGTH('dbo.tbl_dk_orders', 'orderassignedby') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderassignedby VARCHAR(100) NULL;
IF COL_LENGTH('dbo.tbl_dk_orders', 'orderassignedtime') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderassignedtime DATETIME NULL;

IF COL_LENGTH('dbo.tbl_dk_orders', 'orderpicked') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderpicked INT NULL;
IF COL_LENGTH('dbo.tbl_dk_orders', 'orderpickedby') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderpickedby VARCHAR(100) NULL;
IF COL_LENGTH('dbo.tbl_dk_orders', 'orderpickedtime') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderpickedtime DATETIME NULL;

IF COL_LENGTH('dbo.tbl_dk_orders', 'orderdelivered') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderdelivered INT NULL;
IF COL_LENGTH('dbo.tbl_dk_orders', 'orderdeliveredby') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderdeliveredby VARCHAR(100) NULL;
IF COL_LENGTH('dbo.tbl_dk_orders', 'orderdeliveredtime') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderdeliveredtime DATETIME NULL;

IF COL_LENGTH('dbo.tbl_dk_orders', 'ordercancelled') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD ordercancelled INT NULL;
IF COL_LENGTH('dbo.tbl_dk_orders', 'ordercancelledby') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD ordercancelledby VARCHAR(100) NULL;
IF COL_LENGTH('dbo.tbl_dk_orders', 'ordercancelledtime') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD ordercancelledtime DATETIME NULL;

IF COL_LENGTH('dbo.tbl_dk_orders', 'orderrejected') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderrejected INT NULL;
IF COL_LENGTH('dbo.tbl_dk_orders', 'orderrejectedby') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderrejectedby VARCHAR(100) NULL;
IF COL_LENGTH('dbo.tbl_dk_orders', 'orderrejectedtime') IS NULL
    ALTER TABLE dbo.tbl_dk_orders ADD orderrejectedtime DATETIME NULL;
GO

IF COL_LENGTH('dbo.tbl_dk_orders', 'tax') IS NULL
    ALTER TABLE dbo.tbl_dk_orders
    ADD tax DECIMAL(10,2) NOT NULL
        CONSTRAINT DF_tbl_dk_orders_tax
        DEFAULT ((0)) WITH VALUES;
GO

IF COL_LENGTH('dbo.tbl_dk_orders', 'partnerpayoutapplicationid') IS NULL
    ALTER TABLE dbo.tbl_dk_orders
    ADD partnerpayoutapplicationid VARCHAR(100) NULL
        CONSTRAINT DF_tbl_dk_orders_partnerpayoutapplicationid
        DEFAULT ('Partner Not Applied for Payout') WITH VALUES;

IF COL_LENGTH('dbo.tbl_dk_orders', 'partnerpayoutapplicationstatus') IS NULL
    ALTER TABLE dbo.tbl_dk_orders
    ADD partnerpayoutapplicationstatus VARCHAR(100) NULL
        CONSTRAINT DF_tbl_dk_orders_partnerpayoutapplicationstatus
        DEFAULT ('Partner Not Applied for Payout') WITH VALUES;

IF COL_LENGTH('dbo.tbl_dk_orders', 'partnerpayoutpaid') IS NULL
    ALTER TABLE dbo.tbl_dk_orders
    ADD partnerpayoutpaid VARCHAR(10) NULL
        CONSTRAINT DF_tbl_dk_orders_partnerpayoutpaid
        DEFAULT ('0') WITH VALUES;
GO

/* Backfill old rows from the current orderstatus. */
UPDATE dbo.tbl_dk_orders
SET
    orderplaced = ISNULL(orderplaced, 1),
    orderplacedby = ISNULL(orderplacedby, rcu),
    orderplacedtime = ISNULL(orderplacedtime, rcm)
WHERE orderplaced IS NULL;

UPDATE dbo.tbl_dk_orders
SET
    orderaccepted = ISNULL(orderaccepted, 1),
    orderacceptedby = ISNULL(orderacceptedby, luu),
    orderacceptedtime = ISNULL(orderacceptedtime, lum)
WHERE orderstatus IN ('Accepted', 'Preparing', 'Ready', 'Assigned', 'Picked', 'Delivered')
  AND orderaccepted IS NULL;

UPDATE dbo.tbl_dk_orders
SET
    orderpreparing = ISNULL(orderpreparing, 1),
    orderpreparingby = ISNULL(orderpreparingby, luu),
    orderpreparingtime = ISNULL(orderpreparingtime, lum)
WHERE orderstatus IN ('Preparing', 'Ready', 'Assigned', 'Picked', 'Delivered')
  AND orderpreparing IS NULL;

UPDATE dbo.tbl_dk_orders
SET
    orderready = ISNULL(orderready, 1),
    orderreadyby = ISNULL(orderreadyby, luu),
    orderreadytime = ISNULL(orderreadytime, lum)
WHERE orderstatus IN ('Ready', 'Assigned', 'Picked', 'Delivered')
  AND orderready IS NULL;

UPDATE dbo.tbl_dk_orders
SET
    orderassigned = ISNULL(orderassigned, 1),
    orderassignedby = ISNULL(orderassignedby, mappedpartnerid),
    orderassignedtime = ISNULL(orderassignedtime, lum)
WHERE orderstatus IN ('Assigned', 'Picked', 'Delivered')
  AND orderassigned IS NULL;

UPDATE dbo.tbl_dk_orders
SET
    orderpicked = ISNULL(orderpicked, 1),
    orderpickedby = ISNULL(orderpickedby, luu),
    orderpickedtime = ISNULL(orderpickedtime, lum)
WHERE orderstatus IN ('Picked', 'Delivered')
  AND orderpicked IS NULL;

UPDATE dbo.tbl_dk_orders
SET
    orderdelivered = ISNULL(orderdelivered, 1),
    orderdeliveredby = ISNULL(orderdeliveredby, luu),
    orderdeliveredtime = ISNULL(orderdeliveredtime, lum)
WHERE orderstatus = 'Delivered'
  AND orderdelivered IS NULL;

UPDATE dbo.tbl_dk_orders
SET
    ordercancelled = ISNULL(ordercancelled, 1),
    ordercancelledby = ISNULL(ordercancelledby, luu),
    ordercancelledtime = ISNULL(ordercancelledtime, lum)
WHERE orderstatus = 'Cancelled'
  AND ordercancelled IS NULL;

UPDATE dbo.tbl_dk_orders
SET
    orderrejected = ISNULL(orderrejected, 1),
    orderrejectedby = ISNULL(orderrejectedby, luu),
    orderrejectedtime = ISNULL(orderrejectedtime, lum)
WHERE orderstatus = 'Rejected'
  AND orderrejected IS NULL;
GO

ALTER PROCEDURE dbo.sp_dk_GetOrdersByUser
    @userid VARCHAR(36)
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        o.orderid,
        o.orderstatus,
        o.mealtypeid,
        m.mealtypename,
        o.deliverydate,
        o.itemtotal,
        o.deliverycharge,
        o.tax,
        o.totalamount,
        o.paymentmode,
        o.paymentstatus,
        o.rcm AS orderedat,
        o.orderplaced,
        o.orderplacedby,
        o.orderplacedtime,
        o.orderaccepted,
        o.orderacceptedby,
        o.orderacceptedtime,
        o.orderpreparing,
        o.orderpreparingby,
        o.orderpreparingtime,
        o.orderready,
        o.orderreadyby,
        o.orderreadytime,
        o.orderassigned,
        o.orderassignedby,
        o.orderassignedtime,
        o.orderpicked,
        o.orderpickedby,
        o.orderpickedtime,
        o.orderdelivered,
        o.orderdeliveredby,
        o.orderdeliveredtime,
        o.ordercancelled,
        o.ordercancelledby,
        o.ordercancelledtime,
        o.orderrejected,
        o.orderrejectedby,
        o.orderrejectedtime,
        o.partnerpayoutapplicationid,
        o.partnerpayoutapplicationstatus,
        o.partnerpayoutpaid,
        k.kitchenname,
        k.profileimage,
        (SELECT COUNT(*) FROM dbo.tbl_dk_orderitems WHERE orderid = o.orderid) AS itemcount
    FROM dbo.tbl_dk_orders o
    JOIN dbo.tbl_dk_kitchens k ON o.kitchenid = k.kitchenid
    JOIN dbo.tbl_dk_mealtypes m ON o.mealtypeid = m.mealtypeid
    WHERE o.userid = @userid
    ORDER BY o.rcm DESC;
END;
GO

ALTER PROCEDURE dbo.sp_dk_GetOrdersByKitchen
    @kitchenid VARCHAR(36),
    @orderstatus VARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        o.orderid,
        o.orderstatus,
        o.deliverydate,
        o.itemtotal,
        o.deliverycharge,
        o.tax,
        o.totalamount,
        o.paymentmode,
        o.specialinstructions,
        o.rcm AS orderedat,
        o.orderplaced,
        o.orderplacedby,
        o.orderplacedtime,
        o.orderaccepted,
        o.orderacceptedby,
        o.orderacceptedtime,
        o.orderpreparing,
        o.orderpreparingby,
        o.orderpreparingtime,
        o.orderready,
        o.orderreadyby,
        o.orderreadytime,
        o.orderassigned,
        o.orderassignedby,
        o.orderassignedtime,
        o.orderpicked,
        o.orderpickedby,
        o.orderpickedtime,
        o.orderdelivered,
        o.orderdeliveredby,
        o.orderdeliveredtime,
        o.ordercancelled,
        o.ordercancelledby,
        o.ordercancelledtime,
        o.orderrejected,
        o.orderrejectedby,
        o.orderrejectedtime,
        o.partnerpayoutapplicationid,
        o.partnerpayoutapplicationstatus,
        o.partnerpayoutpaid,
        m.mealtypename,
        s.slottime,
        u.name AS username,
        u.mobile AS usermobile,
        (SELECT COUNT(*) FROM dbo.tbl_dk_orderitems WHERE orderid = o.orderid) AS itemcount
    FROM dbo.tbl_dk_orders o
    JOIN dbo.tbl_dk_mealtypes m ON o.mealtypeid = m.mealtypeid
    JOIN dbo.tbl_user u ON o.userid = u.transid
    LEFT JOIN dbo.tbl_dk_timeslots s ON o.slotid = s.slotid
    WHERE o.kitchenid = @kitchenid
      AND (@orderstatus IS NULL OR o.orderstatus = @orderstatus)
    ORDER BY o.deliverydate ASC, s.slottime ASC;
END;
GO

ALTER PROCEDURE dbo.sp_dk_GetOrdersByPartner
    @mappedpartnerid VARCHAR(36)
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        o.orderid,
        o.mappedpartnerid,
        o.orderstatus,
        o.deliverydate,
        o.deliveryaddress,
        o.deliverycity,
        o.latitude,
        o.longitude,
        o.itemtotal,
        o.deliverycharge,
        o.tax,
        o.totalamount,
        o.rcm AS orderedat,
        o.orderplaced,
        o.orderplacedby,
        o.orderplacedtime,
        o.orderaccepted,
        o.orderacceptedby,
        o.orderacceptedtime,
        o.orderpreparing,
        o.orderpreparingby,
        o.orderpreparingtime,
        o.orderready,
        o.orderreadyby,
        o.orderreadytime,
        o.orderassigned,
        o.orderassignedby,
        o.orderassignedtime,
        o.orderpicked,
        o.orderpickedby,
        o.orderpickedtime,
        o.orderdelivered,
        o.orderdeliveredby,
        o.orderdeliveredtime,
        o.ordercancelled,
        o.ordercancelledby,
        o.ordercancelledtime,
        o.orderrejected,
        o.orderrejectedby,
        o.orderrejectedtime,
        o.partnerpayoutapplicationid,
        o.partnerpayoutapplicationstatus,
        o.partnerpayoutpaid,
        m.mealtypename,
        s.slottime,
        k.kitchenname,
        k.address AS kitchenaddress,
        k.latitude AS kitchenlat,
        k.longitude AS kitchenlng,
        u.name AS username,
        u.mobile AS usermobile
    FROM dbo.tbl_dk_orders o
    JOIN dbo.tbl_dk_kitchens k ON o.kitchenid = k.kitchenid
    JOIN dbo.tbl_dk_mealtypes m ON o.mealtypeid = m.mealtypeid
    JOIN dbo.tbl_user u ON o.userid = u.transid
    LEFT JOIN dbo.tbl_dk_timeslots s ON o.slotid = s.slotid
    WHERE
        (
            o.mappedpartnerid = @mappedpartnerid
            AND o.orderstatus IN ('Assigned', 'Picked')
        )
        OR
        (
            o.mappedpartnerid IS NULL
            AND o.orderstatus = 'Ready'
        )
    ORDER BY o.deliverydate ASC, s.slottime ASC;
END;
GO

SELECT TOP 20
    orderid,
    orderstatus,
    orderplaced,
    orderplacedby,
    orderplacedtime,
    orderaccepted,
    orderacceptedby,
    orderacceptedtime,
    orderpreparing,
    orderpreparingtime,
    orderready,
    orderreadytime,
    orderassigned,
    orderassignedtime,
    orderpicked,
    orderpickedtime,
    orderdelivered,
    orderdeliveredtime,
    ordercancelled,
    ordercancelledtime,
    orderrejected,
    orderrejectedtime
FROM dbo.tbl_dk_orders
ORDER BY rcm DESC;
GO
