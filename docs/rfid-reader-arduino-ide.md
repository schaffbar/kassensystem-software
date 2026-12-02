# Setup

## Arduino IDE

This guide describes step by step how to compile the rfidReader software with the Arduino IDE (version 2.x) and flash
it onto the ESP32.

### 1. Get the repository

```bash
git clone https://github.com/schaffbar/kassensystem.git
```

The relevant folder structure:

```bash
kassensystem/
├── ArduinoIDE_libraries/        <- all required libraries (included in the repo)
└── rfidReader_ArduinoIDE/
    └── rfidReader/              <- the sketch (rfidReader.ino + further .ino/.h files)
```

### 2. Install the Arduino IDE

Download from <https://www.arduino.cc/en/software/> and install.

### 3. Install the ESP32 board package

1. Open **File → Preferences**.
2. Under **Additional boards manager URLs** enter this URL:

   ```txt
   https://espressif.github.io/arduino-esp32/package_esp32_index.json
   ```

3. Open **Tools → Board → Boards Manager**, search for `esp32` and install **esp32 by Espressif Systems**.

Detailed guide: <https://docs.espressif.com/projects/arduino-esp32/en/latest/installing.html>

### 4. Provide the libraries

The Arduino IDE looks for libraries **only** in the folder `libraries` inside the _Sketchbook location_. A folder
`libraries` directly in the sketch folder (`rfidReader/libraries`) is **not** found.

1. Open **File → Preferences** and read the path under **Sketchbook location** (default on Windows:
   `C:\Users\<Name>\Documents\Arduino`).
2. Copy the **content** of `kassensystem/ArduinoIDE_libraries/` into `<Sketchbook location>/libraries/`. Afterwards
   e.g. `<Sketchbook location>/libraries/RFID_MFRC522v2/src/MFRC522v2.h` has to exist.
3. **Close the Arduino IDE completely and restart it**, so that the libraries are read in.

Alternative: set the Sketchbook location to `kassensystem/rfidReader_ArduinoIDE` and copy `ArduinoIDE_libraries` there
as `rfidReader_ArduinoIDE/libraries`.

Included libraries (as of 0.5.2):

| Library                      | Version | Used for                       |
| ---------------------------- | ------- | ------------------------------ |
| RFID_MFRC522v2               | 2.0.6   | RFID reader                    |
| ArduinoJson                  | 7.4.1   | Communication with the server  |
| ESP32Time                    | 2.0.6   | Time                           |
| Adafruit GFX Library         | 1.12.1  | Graphics                       |
| Adafruit ILI9341             | 1.6.1   | TFT display                    |
| Adafruit ImageReader Library | 2.9.2   | BMP images from the SD card    |
| Adafruit SPIFlash            | 5.1.1   | Dependency of ImageReader      |
| Adafruit EPD                 | 4.5.6   | Dependency of ImageReader      |
| Adafruit BusIO               | 1.17.0  | Dependency of Adafruit libs    |
| SdFat - Adafruit Fork        | 2.2.54  | SD card                        |
| RAK14014-FT6336U             | 1.0.1   | Touch controller               |

### 5. Create the credentials (`netcred.h`)

The file `netcred.h` with the Wi-Fi and server data is **not** in the repository and has to be created in the sketch
folder `rfidReader/`:

```cpp
/*
  netcred = networkcredentials
  the Wi-Fi and server information is kept here
*/
const char* WiFiSsid   = "WIFI-NAME";
const char* WiFiPassWd = "WIFI-PASSWORD";

const uint port = 5000;          // port of the server (TimeMachine)
const char* ip  = "192.168.x.x"; // server name or IP address
```

**Important:** never commit this file (it contains the Wi-Fi password).

### 6. Choose the hardware variant in the code

At the start of `rfidReader.ino`:

```cpp
//#define BREADBOARD          // ESP32 Dev Module
#define PCB                   // ESP32 C3 on the circuit board
#define RFIDREADERRIGHT       // RFID reader to the right of the display
```

- **PCB** – circuit board version 2024 with ESP32-C3 (default).
- **BREADBOARD** – build on the breadboard with a regular ESP32. Only **one** of the two may be active at a time.
- **RFIDREADERRIGHT** – sets the orientation of the display. Comment it out when the RFID reader is mounted to the left
  of the display.

The matching pins are in `pinoutdef.h`.

### 7. Board settings

Under **Tools**:

| Setting         | PCB                   | BREADBOARD            |
| --------------- | --------------------- | --------------------- |
| Board           | `ESP32C3 Dev Module`  | `ESP32 Dev Module`    |
| USB CDC On Boot | **Enabled**           | –                     |
| Port            | COM port of the ESP32 | COM port of the ESP32 |

Without _USB CDC On Boot: Enabled_ the ESP32-C3 shows no output in the Serial Monitor.

### 8. Compile and flash

1. Open `rfidReader_ArduinoIDE/rfidReader/rfidReader.ino` (the other files are loaded as tabs automatically).
2. **Verify** (✓) to compile, **Upload** (→) to flash.
3. Open **Tools → Serial Monitor** with **115200 baud**. At start the SW version and the server name are printed.

### 9. SD card

The images for the display (`rfid.bmp`, `gate.bmp`, `cash.bmp`, `motor.bmp`, `check.bmp`, `error.bmp`, `wlgrnsm.bmp`,
...) are read from an SD card in the root directory. Without an SD card the Serial Monitor reports `SD begin() failed`
and no images are shown.

### Common errors

| Error message                                              | Cause / solution                                                                    |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `MFRC522v2.h: No such file or directory` (or another `.h`) | Libraries are not in `<Sketchbook location>/libraries` → step 4, restart the IDE.   |
| `netcred.h: No such file or directory`                     | File missing → step 5.                                                              |
| No output in the Serial Monitor                            | Set _USB CDC On Boot_ to _Enabled_, baud rate 115200.                               |
| Display upside down / wrong orientation                    | Toggle `RFIDREADERRIGHT`.                                                           |
| `SD begin() failed`                                        | SD card missing or not FAT formatted.                                               |
