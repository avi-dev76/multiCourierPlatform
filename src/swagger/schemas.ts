/**
 * @openapi
 * components:
 *   schemas:
 *     OrderInput:
 *       type: object
 *       required:
 *         - courier_partner
 *         - orderNumber
 *         - consName
 *         - consMobile
 *         - consEmail
 *         - consAddress
 *         - consCity
 *         - consState
 *         - consPincode
 *         - consCountry
 *         - shprName
 *         - shprMobile
 *         - shprEmail
 *         - shprAddress
 *         - shprCity
 *         - shprState
 *         - shprPincode
 *         - shprCountry
 *         - weight
 *         - length
 *         - breadth
 *         - height
 *         - declaredValue
 *         - collectableValue
 *         - payMode
 *       properties:
 *         courier_partner:
 *           type: string
 *           description: Supported courier provider name.
 *           example: "UrbaneBolt"
 *         customerCode:
 *           type: string
 *           example: "UEBCUS0008"
 *         orderNumber:
 *           type: string
 *           description: Unique internal identifier used as the idempotency key.
 *           example: "UATTESTUEBCUS00182"
 *         declaredValue:
 *           type: number
 *           example: 100
 *         itemDescription:
 *           type: string
 *           example: "BOOKS"
 *         collectableValue:
 *           type: number
 *           example: 1
 *         height:
 *           type: number
 *           example: 10
 *         length:
 *           type: number
 *           example: 12
 *         pieces:
 *           type: integer
 *           example: 1
 *         weight:
 *           type: number
 *           example: 1.1
 *         breadth:
 *           type: number
 *           example: 10
 *         serviceType:
 *           type: string
 *           example: "SDD"
 *         payMode:
 *           type: string
 *           enum: [COD, PPD]
 *           example: "COD"
 *         rtnCity:
 *           type: string
 *           example: "Govindpura"
 *         rtnName:
 *           type: string
 *           example: "Rohit Athaley"
 *         consCity:
 *           type: string
 *           example: "Surat"
 *         consName:
 *           type: string
 *           example: "Satyam Convent School"
 *         rtnEmail:
 *           type: string
 *           format: email
 *           example: "bhopal@mbdgroup.com"
 *         rtnState:
 *           type: string
 *           example: "BHOPAL"
 *         shprCity:
 *           type: string
 *           example: "Govindpura"
 *         shprName:
 *           type: string
 *           example: "Rohit Athaley"
 *         consEmail:
 *           type: string
 *           format: email
 *           example: "TEST2@AIL.COM"
 *         consState:
 *           type: string
 *           example: "GUJRAT"
 *         rtnMobile:
 *           type: integer
 *           example: 9425018023
 *         shprEmail:
 *           type: string
 *           format: email
 *           example: "bhopal@mbdgroup.com"
 *         shprState:
 *           type: string
 *           example: "BHOPAL"
 *         consMobile:
 *           type: integer
 *           example: 8320226438
 *         rtnAddress:
 *           type: string
 *           example: "HOLY FAITH INTERNATIONAL P LTD,Plot No.l37-138-139 Sector-I Spl.Industrial Area Govindpura"
 *         rtnAddressType:
 *           type: string
 *           example: "Seller"
 *         rtnCountry:
 *           type: string
 *           example: "INDIA"
 *         rtnPincode:
 *           type: integer
 *           example: 122017
 *         shprMobile:
 *           type: integer
 *           example: 9425018023
 *         consAddress:
 *           type: string
 *           example: "Plot No. 26-27, Om Nagar Society,Sumbhal, Surat (Deepak Sir)"
 *         consAddressType:
 *           type: string
 *           example: "Home"
 *         consCountry:
 *           type: string
 *           example: "INDIA"
 *         consPincode:
 *           type: integer
 *           example: 122001
 *         invoiceNumber:
 *           type: string
 *           example: "INV0002"
 *         invoiceDate:
 *           type: string
 *           format: date
 *           example: "2024-10-02"
 *         shprAddress:
 *           type: string
 *           example: "HOLY FAITH INTERNATIONAL P LTD,Plot No.l37-138-139 Sector-I Spl.Industrial Area Govindpura"
 *         shprAddressType:
 *           type: string
 *           example: "Seller"
 *         shprCountry:
 *           type: string
 *           example: "INDIA"
 *         shprPincode:
 *           type: integer
 *           example: 122001
 *         invoiceValue:
 *           type: number
 *           example: 10
 *         itemQuantity:
 *           type: integer
 *           example: 1
 *
 *     CreateOrderResponse:
 *       type: object
 *       properties:
 *         orderId:
 *           type: string
 *         awbNumber:
 *           type: string
 *         routeCode:
 *           type: string
 *         shippingLabel:
 *           type: string
 *         status:
 *           type: string
 *
 *     Order:
 *       allOf:
 *         - $ref: '#/components/schemas/OrderInput'
 *         - type: object
 *           properties:
 *             status:
 *               type: string
 *               description: Current normalized order state.
 *               example: "CREATED"
 *             awbNumber:
 *               type: string
 *               description: Waybill tracking number.
 *               example: "200000001170"
 *             courier_request_payload:
 *               type: object
 *               description: Raw request payload logged.
 *             courier_response_payload:
 *               type: object
 *               description: Raw response payload logged.
 *             createdAt:
 *               type: string
 *               format: date-time
 *             updatedAt:
 *               type: string
 *               format: date-time
 *
 *     BulkOrderResult:
 *       type: object
 *       properties:
 *         total:
 *           type: integer
 *           example: 2
 *         success_count:
 *           type: integer
 *           example: 1
 *         failure_count:
 *           type: integer
 *           example: 1
 *         results:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               orderId:
 *                 type: string
 *                 example: "MCP-20241002-000001"
 *               routeCode:
 *                 type: string
 *               shippingLabel:
 *                 type: string
 *               success:
 *                 type: boolean
 *                 example: true
 *               status:
 *                 type: string
 *                 example: "CREATED"
 *               awbNumber:
 *                 type: string
 *                 example: "200000001170"
 *               error:
 *                 type: string
 *                 description: Set if success is false.
 *                 example: "One of the pincodes is not serviceable."
 *
 *     NormalizedError:
 *       type: object
 *       properties:
 *         success:
 *           type: boolean
 *           example: false
 *         error:
 *           type: object
 *           properties:
 *             code:
 *               type: string
 *               example: "COURIER_SERVICEABILITY_ERROR"
 *             message:
 *               type: string
 *               example: "One of the pincodes (shipper: 111111, customer: 222222) is not serviceable."
 *             details:
 *               type: object
 *               nullable: true
 */
export const swaggerSchemas = {};
