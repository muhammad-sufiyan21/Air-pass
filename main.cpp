// ====================================================
//  AirPass: Smart Flight Ticket Booking System
//  Programming Fundamentals (PF) Semester Project
// ====================================================

#include <iostream>     // input and output (cin, cout)
#include <fstream>      // file handling
#include <string>       // text (string)
#include <iomanip>      // setw and setprecision
#include <ctime>        // current date and time
#include <cstdlib>      // exit()
#include <cctype>       // toupper()
using namespace std;

// ---------------- Fixed values ----------------
const int CITIES = 10;      // total cities
const int SLOTS = 12;       // one flight every 2 hours (12 in a day)
const int SHOWN = 4;        // flights shown: 2 departed and 2 available
const int ROWS = 5;         // seat rows
const int COLS = 4;         // seats in one row (A B C D)

// ---------------- Arrays ----------------
string city[CITIES] = {"Karachi", "Lahore", "Islamabad", "Rawalpindi", "Multan",
                       "Faisalabad", "Peshawar", "Quetta", "Sialkot", "Bahawalpur"};

// distance in km (approximate). 0 means no flight
int distanceKm[CITIES][CITIES] = {
    {   0, 1030, 1150, 1150,  730,  950, 1100,  590, 1100,  700},
    {1030,    0,  270,  270,  310,  120,  380,  710,  100,  380},
    {1150,  270,    0,    0,  450,  250,  150,  690,  190,  530},
    {1150,  270,    0,    0,  450,  250,  150,  690,  190,  530},
    { 730,  310,  450,  450,    0,  200,  470,  470,  390,   90},
    { 950,  120,  250,  250,  200,    0,  320,  620,  180,  270},
    {1100,  380,  150,  150,  470,  320,    0,  610,  320,  550},
    { 590,  710,  690,  690,  470,  620,  610,    0,  760,  500},
    {1100,  100,  190,  190,  390,  180,  320,  760,    0,  470},
    { 700,  380,  530,  530,   90,  270,  550,  500,  470,    0}
};

// departure timings: one flight every 2 hours
string flightTime[SLOTS] = {"01:00 AM", "03:00 AM", "05:00 AM", "07:00 AM",
                            "09:00 AM", "11:00 AM", "01:00 PM", "03:00 PM",
                            "05:00 PM", "07:00 PM", "09:00 PM", "11:00 PM"};

// extra amount (or discount) for each timing
int timeCharge[SLOTS] = {-500, -500, 0, 500, 1500, 1000, 500, 0, 1000, 2000, 1500, 500};

// seat map: true = booked, false = available
bool booked[ROWS][COLS];

// ---------------- Get a date, e.g. 20261129 ----------------
// day = 0 means today, 1 means tomorrow, -1 means yesterday
int getDate(int day)
{
    time_t now = time(0) + day * 86400;     // 86400 seconds = 1 day
    tm *t = localtime(&now);                // convert to local date and time
    return (t->tm_year + 1900) * 10000 + (t->tm_mon + 1) * 100 + t->tm_mday;
}

// ---------------- Get current time in minutes ----------------
int getCurrentMinutes()
{
    time_t now = time(0);
    tm *t = localtime(&now);
    return t->tm_hour * 60 + t->tm_min;
}

// ---------------- Has this flight departed? ----------------
bool hasDeparted(int date, int slot)
{
    int today = getDate(0);
    int departure = 60 + slot * 120;        // minutes after 12 AM

    if (date < today)
        return true;
    if (date == today && getCurrentMinutes() > departure)
        return true;
    return false;
}

// ---------------- Read a correct number from user ----------------
int readNumber(int low, int high)
{
    int number;
    cin >> number;

    while (cin.fail() || number < low || number > high)
    {
        if (cin.eof())
            exit(0);
        cin.clear();                    // remove the error
        cin.ignore(1000, '\n');         // remove the wrong input
        cout << "Wrong input! Enter " << low << " to " << high << ": ";
        cin >> number;
    }
    cin.ignore(1000, '\n');
    return number;
}

// ---------------- Read luggage weight ----------------
double readWeight()
{
    double weight;
    cout << "Enter luggage weight in kg (0-100): ";
    cin >> weight;

    while (cin.fail() || weight < 0 || weight > 100)
    {
        if (cin.eof())
            exit(0);
        cin.clear();
        cin.ignore(1000, '\n');
        cout << "Wrong weight! Enter 0 to 100: ";
        cin >> weight;
    }
    cin.ignore(1000, '\n');
    return weight;
}

// ---------------- Luggage fine: 20 kg free, Rs 500 per extra kg ----------------
double luggageFine(double weight)
{
    if (weight > 20)
        return (weight - 20) * 500;
    else
        return 0;
}

// ---------------- File handling: mark booked seats of one flight ----------------
// returns the number of booked seats
int loadSeats(int date, int from, int to, int slot)
{
    // first make all seats available
    for (int r = 0; r < ROWS; r++)
    {
        for (int c = 0; c < COLS; c++)
            booked[r][c] = false;
    }

    int count = 0;
    int id, fDate, fFrom, fTo, fSlot, row, col;
    double weight, fare, fine;
    string name, cnic;

    ifstream file("bookings.txt");

    // read records one by one
    while (file >> id >> fDate >> fFrom >> fTo >> fSlot >> row >> col >> weight >> fare >> fine)
    {
        file.ignore();
        getline(file, name);
        getline(file, cnic);

        // is this record for the same date and flight?
        if (fDate == date && fFrom == from && fTo == to && fSlot == slot)
        {
            booked[row][col] = true;
            count++;
        }
    }
    file.close();
    return count;
}

// ---------------- Next booking ID ----------------
int getNextID()
{
    int nextID = 1001;
    int id, date, from, to, slot, row, col;
    double weight, fare, fine;
    string name, cnic;

    ifstream file("bookings.txt");

    while (file >> id >> date >> from >> to >> slot >> row >> col >> weight >> fare >> fine)
    {
        file.ignore();
        getline(file, name);
        getline(file, cnic);
        nextID = id + 1;
    }
    file.close();
    return nextID;
}

// ---------------- Dynamic pricing ----------------
double getFare(int from, int to, int slot, int bookedSeats)
{
    double fare = 6000 + distanceKm[from][to] * 10 + timeCharge[slot];
    int totalSeats = ROWS * COLS;

    // if 70% or more seats are booked, add 15%
    if (bookedSeats * 100 >= totalSeats * 70)
        fare = fare + fare * 0.15;

    return fare;
}

// ---------------- Show seat map ----------------
void showSeatMap()
{
    cout << "\n            FRONT OF PLANE\n";
    cout << "          A    B        C    D\n";

    for (int r = 0; r < ROWS; r++)
    {
        cout << "  Row " << r + 1 << " ";

        for (int c = 0; c < COLS; c++)
        {
            if (c == 2)
                cout << "    ";             // aisle

            if (booked[r][c] == true)
                cout << "[XX] ";
            else
                cout << "[" << r + 1 << char('A' + c) << "] ";
        }
        cout << endl;
    }
    cout << "  [XX] = Booked\n";
}

// ---------------- View flights and book a ticket ----------------
void bookTicket()
{
    // Step 1: choose route
    cout << "\n------ CITIES ------\n";
    for (int i = 0; i < CITIES; i++)
        cout << i + 1 << ". " << city[i] << endl;

    cout << "From city (1-10): ";
    int from = readNumber(1, CITIES) - 1;
    cout << "To city (1-10): ";
    int to = readNumber(1, CITIES) - 1;

    if (distanceKm[from][to] == 0)
    {
        cout << "No flight on this route (same city or same airport).\n";
        return;
    }

    // Step 2: show 4 flights (2 departed and 2 coming)
    int now = getCurrentMinutes();
    int next = (now + 59) / 120;            // number of the next flight today

    int slots[SHOWN];                       // timing of each shown flight
    int dates[SHOWN];                       // date of each shown flight

    cout << "\nFlights: " << city[from] << " to " << city[to] << endl;
    cout << left << setw(5) << "No." << setw(11) << "Day" << setw(11) << "Time"
         << setw(12) << "Fare (Rs)" << setw(7) << "Seats" << "Status" << endl;

    for (int i = 0; i < SHOWN; i++)
    {
        int number = next - 2 + i;          // 2 before and 2 after
        int day = 0;                        // today
        string dayName = "Today";

        if (number < 0)                     // flight of yesterday
        {
            number = number + SLOTS;
            day = -1;
            dayName = "Yesterday";
        }
        else if (number >= SLOTS)           // flight of tomorrow
        {
            number = number - SLOTS;
            day = 1;
            dayName = "Tomorrow";
        }

        slots[i] = number;
        dates[i] = getDate(day);

        int count = loadSeats(dates[i], from, to, slots[i]);

        cout << setw(5) << i + 1 << setw(11) << dayName << setw(11) << flightTime[number]
             << setw(12) << getFare(from, to, number, count)
             << setw(7) << ROWS * COLS - count;

        if (hasDeparted(dates[i], slots[i]))
            cout << "DEPARTED" << endl;
        else if (count == ROWS * COLS)
            cout << "FULL" << endl;
        else
            cout << "AVAILABLE" << endl;
    }
    cout << right;
    cout << "(New flights open every 2 hours)\n";

    // Step 3: choose flight
    int slot, date, count;

    while (true)
    {
        cout << "\nSelect flight (1-4, 0 = back): ";
        int choice = readNumber(0, SHOWN);
        if (choice == 0)
            return;

        slot = slots[choice - 1];
        date = dates[choice - 1];
        count = loadSeats(date, from, to, slot);

        if (hasDeparted(date, slot))
            cout << "Sorry, this flight has already DEPARTED.\n";
        else if (count == ROWS * COLS)
            cout << "Sorry, this flight is full.\n";
        else
            break;
    }

    // Step 4: seat map and seat selection
    showSeatMap();

    double fare = getFare(from, to, slot, count);
    if (count * 100 >= ROWS * COLS * 70)
        cout << "\n*** SURGE PRICING: 70% seats booked, fare is 15% higher ***\n";
    cout << "Ticket fare: Rs " << fare << endl;

    string seat;
    int row, col;

    while (true)
    {
        cout << "\nEnter seat (e.g. 2B, 0 = back): ";
        if (!getline(cin, seat))
            exit(0);

        if (seat == "0")
            return;

        if (seat.length() == 2)
        {
            row = seat[0] - '1';                // '1' becomes 0
            col = toupper(seat[1]) - 'A';       // 'A' becomes 0

            if (row >= 0 && row < ROWS && col >= 0 && col < COLS)
            {
                if (booked[row][col] == false)
                    break;                      // correct and free seat
                cout << "This seat is already booked!";
                continue;
            }
        }
        cout << "Invalid seat!";
    }

    // Step 5: passenger details
    string name = "", cnic = "";

    while (name == "")
    {
        cout << "Passenger name: ";
        if (!getline(cin, name))
            exit(0);
    }
    while (cnic == "")
    {
        cout << "CNIC number: ";
        if (!getline(cin, cnic))
            exit(0);
    }

    double weight = readWeight();
    double fine = luggageFine(weight);
    double total = fare + fine;

    cout << "\nTicket Fare  : Rs " << fare;
    cout << "\nLuggage Fine : Rs " << fine;
    cout << "\nTotal Bill   : Rs " << total << endl;
    cout << "Confirm booking? (1 = Yes, 0 = No): ";

    if (readNumber(0, 1) == 0)
    {
        cout << "Booking cancelled.\n";
        return;
    }

    // check time again before saving
    if (hasDeparted(date, slot))
    {
        cout << "Sorry, the flight has departed.\n";
        return;
    }

    // Step 6: save record in file
    int id = getNextID();
    ofstream file("bookings.txt", ios::app);    // app = add at the end

    if (!file)
    {
        cout << "File error! Booking not saved.\n";
        return;
    }

    file << fixed << setprecision(2);
    file << id << " " << date << " " << from << " " << to << " " << slot << " "
         << row << " " << col << " " << weight << " " << fare << " " << fine << endl;
    file << name << endl;
    file << cnic << endl;
    file.close();

    // Step 7: boarding pass
    cout << "\n==========================================\n";
    cout << "          AIRPASS BOARDING PASS\n";
    cout << "==========================================\n";
    cout << " Booking ID   : " << id << endl;
    cout << " Passenger    : " << name << endl;
    cout << " CNIC         : " << cnic << endl;
    cout << " Flight       : AP" << from << to << slot + 1 << endl;
    cout << " From         : " << city[from] << endl;
    cout << " To           : " << city[to] << endl;
    cout << " Date         : " << date % 100 << "-" << date / 100 % 100 << "-" << date / 10000 << endl;
    cout << " Time         : " << flightTime[slot] << endl;
    cout << " Seat         : " << row + 1 << char('A' + col) << endl;
    cout << " Luggage      : " << weight << " kg" << endl;
    cout << "------------------------------------------\n";
    cout << " Ticket Fare  : Rs " << fare << endl;
    cout << " Luggage Fine : Rs " << fine << endl;
    cout << " TOTAL BILL   : Rs " << total << endl;
    cout << "==========================================\n";
}

// ---------------- Luggage calculator ----------------
void luggageCalculator()
{
    cout << "\n--- Luggage Calculator (20 kg free, Rs 500 per extra kg) ---\n";
    double weight = readWeight();
    cout << "Fine: Rs " << luggageFine(weight) << endl;
}

// ---------------- View saved records ----------------
void viewRecords()
{
    int id, date, from, to, slot, row, col;
    double weight, fare, fine;
    string name, cnic;
    int total = 0;

    ifstream file("bookings.txt");

    cout << "\n------------ SAVED RECORDS ------------\n";

    while (file >> id >> date >> from >> to >> slot >> row >> col >> weight >> fare >> fine)
    {
        file.ignore();
        getline(file, name);
        getline(file, cnic);

        cout << "ID: " << id << "   Name: " << name << "   CNIC: " << cnic << endl;
        cout << city[from] << " to " << city[to] << "   " << flightTime[slot]
             << "   Seat: " << row + 1 << char('A' + col) << endl;
        cout << "Total Bill: Rs " << fare + fine << endl;
        cout << "---------------------------------------\n";
        total++;
    }
    file.close();

    cout << "Total records: " << total << endl;
}

// ---------------- Main function ----------------
int main()
{
    cout << fixed << setprecision(2);       // show 2 decimal places
    int choice;

    do
    {
        cout << "\n====================================\n";
        cout << "   AIRPASS FLIGHT BOOKING SYSTEM\n";
        cout << "====================================\n";
        cout << "1. View Flights and Book Ticket\n";
        cout << "2. Luggage Fine Calculator\n";
        cout << "3. View Saved Records\n";
        cout << "0. Exit\n";
        cout << "Enter your choice: ";

        choice = readNumber(0, 3);

        switch (choice)
        {
        case 1:
            bookTicket();
            break;
        case 2:
            luggageCalculator();
            break;
        case 3:
            viewRecords();
            break;
        case 0:
            cout << "Thank you for using AirPass!\n";
            break;
        }
    } while (choice != 0);

    return 0;
}
