class CapacitorCoCubeSerial {
    constructor() {
        this.transport = null;
        this.feature_SerialInputBuffers = [];
    }

    async connect(options = {}) {
        if (this.isConnected()) return;

        if (options.transport === 'usb') {
            await this.connectUSB(options);
            return;
        }

        if (options.transport !== 'ble') {
            const usbConnected = await this.tryConnectUSB();
            if (usbConnected) return;
        }

        if (!window.CapacitorBLESerial) {
            throw new Error('No CoCube serial transport is available');
        }

        const bleSerial = new window.CapacitorBLESerial();
        await bleSerial.connect();
        if (bleSerial.isConnected()) {
            this.setTransport(bleSerial);
        }
    }

    async disconnect() {
        if (!this.transport) {
            this.feature_SerialInputBuffers = [];
            return;
        }

        await this.transport.disconnect();
        this.transport = null;
        this.feature_SerialInputBuffers = [];
    }

    isConnected() {
        return Boolean(this.transport && this.transport.isConnected());
    }

    write_data(data) {
        if (!this.transport) return 0;
        return this.transport.write_data(data);
    }

    async setDTR(value) {
        if (this.transport && this.transport.setDTR) {
            await this.transport.setDTR(value);
        }
    }

    async setRTS(value) {
        if (this.transport && this.transport.setRTS) {
            await this.transport.setRTS(value);
        }
    }

    async tryConnectUSB() {
        if (!window.CapacitorUSBSerial) return false;

        try {
            await this.connectUSB();
            return true;
        } catch (error) {
            return false;
        }
    }

    async connectUSB(options = {}) {
        if (!window.CapacitorUSBSerial) {
            throw new Error('USB serial transport is not available');
        }

        const usbSerial = new window.CapacitorUSBSerial();
        await usbSerial.connect(options);
        if (!usbSerial.isConnected()) {
            throw new Error('USB serial connection failed');
        }

        this.setTransport(usbSerial);
    }

    setTransport(transport) {
        this.transport = transport;
        this.feature_SerialInputBuffers = transport.feature_SerialInputBuffers;
    }
}

window.CapacitorCoCubeSerial = CapacitorCoCubeSerial;
