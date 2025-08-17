import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  ScrollView,
  TextInput,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { X, MapPin, Search, Check, Globe, ChevronRight } from 'lucide-react-native';

interface LocationSelectorProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (location: string) => void;
  selectedLocation?: string;
}

// Organized by continents and countries
const LOCATIONS = {
  "North America": {
    "United States": [
      "New York, NY", "Los Angeles, CA", "Chicago, IL", "Houston, TX", "Phoenix, AZ", 
      "Philadelphia, PA", "San Antonio, TX", "San Diego, CA", "Dallas, TX", "San Jose, CA",
      "Austin, TX", "Jacksonville, FL", "Fort Worth, TX", "Columbus, OH", "Charlotte, NC",
      "San Francisco, CA", "Indianapolis, IN", "Seattle, WA", "Denver, CO", "Washington, DC",
      "Boston, MA", "El Paso, TX", "Nashville, TN", "Detroit, MI", "Portland, OR",
      "Las Vegas, NV", "Oklahoma City, OK", "Memphis, TN", "Louisville, KY", "Baltimore, MD",
      "Milwaukee, WI", "Albuquerque, NM", "Tucson, AZ", "Fresno, CA", "Sacramento, CA",
      "Atlanta, GA", "Miami, FL", "Oakland, CA", "Minneapolis, MN", "Cleveland, OH",
      "Wichita, KS", "Arlington, TX", "New Orleans, LA", "Bakersfield, CA", "Tampa, FL",
      "Honolulu, HI", "Aurora, CO", "Anaheim, CA", "Santa Ana, CA", "St. Louis, MO"
    ],
    "Canada": [
      "Toronto, ON", "Montreal, QC", "Vancouver, BC", "Calgary, AB", "Edmonton, AB",
      "Ottawa, ON", "Winnipeg, MB", "Quebec City, QC", "Hamilton, ON", "Kitchener, ON",
      "London, ON", "Victoria, BC", "Halifax, NS", "Oshawa, ON", "Windsor, ON",
      "Saskatoon, SK", "Regina, SK", "St. John's, NL", "Kelowna, BC", "Barrie, ON"
    ],
    "Mexico": [
      "Mexico City", "Guadalajara", "Monterrey", "Puebla", "Tijuana",
      "León", "Juárez", "Zapopan", "Mérida", "Cancún"
    ]
  },
  "Europe": {
    "United Kingdom": [
      "London", "Birmingham", "Manchester", "Glasgow", "Liverpool",
      "Bristol", "Edinburgh", "Cardiff", "Leeds", "Sheffield",
      "Newcastle", "Belfast", "Nottingham", "Aberdeen", "Leicester"
    ],
    "Germany": [
      "Berlin", "Hamburg", "Munich", "Cologne", "Frankfurt",
      "Stuttgart", "Düsseldorf", "Dortmund", "Essen", "Leipzig",
      "Bremen", "Dresden", "Hanover", "Nuremberg", "Duisburg"
    ],
    "France": [
      "Paris", "Marseille", "Lyon", "Toulouse", "Nice",
      "Nantes", "Strasbourg", "Montpellier", "Bordeaux", "Lille",
      "Rennes", "Reims", "Saint-Étienne", "Toulon", "Le Havre"
    ],
    "Italy": [
      "Rome", "Milan", "Naples", "Turin", "Palermo",
      "Genoa", "Bologna", "Florence", "Bari", "Catania",
      "Venice", "Verona", "Messina", "Padua", "Trieste"
    ],
    "Spain": [
      "Madrid", "Barcelona", "Valencia", "Seville", "Zaragoza",
      "Málaga", "Murcia", "Palma", "Las Palmas", "Bilbao",
      "Alicante", "Córdoba", "Valladolid", "Vigo", "Gijón"
    ],
    "Netherlands": [
      "Amsterdam", "Rotterdam", "The Hague", "Utrecht", "Eindhoven",
      "Tilburg", "Groningen", "Almere", "Breda", "Nijmegen"
    ],
    "Poland": [
      "Warsaw", "Kraków", "Łódź", "Wrocław", "Poznań",
      "Gdańsk", "Szczecin", "Bydgoszcz", "Lublin", "Katowice"
    ],
    "Sweden": [
      "Stockholm", "Gothenburg", "Malmö", "Uppsala", "Västerås",
      "Örebro", "Linköping", "Helsingborg", "Jönköping", "Norrköping"
    ],
    "Norway": [
      "Oslo", "Bergen", "Trondheim", "Stavanger", "Drammen",
      "Fredrikstad", "Kristiansand", "Sandnes", "Tromsø", "Sarpsborg"
    ],
    "Denmark": [
      "Copenhagen", "Aarhus", "Odense", "Aalborg", "Frederiksberg",
      "Esbjerg", "Randers", "Kolding", "Horsens", "Vejle"
    ],
    "Finland": [
      "Helsinki", "Espoo", "Tampere", "Vantaa", "Oulu",
      "Turku", "Jyväskylä", "Lahti", "Kuopio", "Kouvola"
    ],
    "Ireland": [
      "Dublin", "Cork", "Limerick", "Galway", "Waterford",
      "Drogheda", "Dundalk", "Swords", "Bray", "Navan"
    ],
    "Portugal": [
      "Lisbon", "Porto", "Amadora", "Braga", "Coimbra",
      "Funchal", "Setúbal", "Aveiro", "Évora", "Faro"
    ],
    "Greece": [
      "Athens", "Thessaloniki", "Patras", "Heraklion", "Larissa",
      "Volos", "Ioannina", "Chania", "Rhodes", "Chalcis"
    ],
    "Switzerland": [
      "Zurich", "Geneva", "Basel", "Lausanne", "Bern",
      "Winterthur", "Lucerne", "St. Gallen", "Lugano", "Biel/Bienne"
    ],
    "Austria": [
      "Vienna", "Graz", "Linz", "Salzburg", "Innsbruck",
      "Klagenfurt", "Villach", "Wels", "Sankt Pölten", "Dornbirn"
    ],
    "Belgium": [
      "Brussels", "Antwerp", "Ghent", "Charleroi", "Liège",
      "Bruges", "Namur", "Leuven", "Mons", "Aalst"
    ],
    "Czech Republic": [
      "Prague", "Brno", "Ostrava", "Pilsen", "Liberec",
      "Olomouc", "České Budějovice", "Hradec Králové", "Ústí nad Labem", "Pardubice"
    ],
    "Hungary": [
      "Budapest", "Debrecen", "Szeged", "Miskolc", "Pécs",
      "Győr", "Nyíregyháza", "Kecskemét", "Székesfehérvár", "Szombathely"
    ]
  },
  "Asia": {
    "China": [
      "Shanghai", "Beijing", "Guangzhou", "Shenzhen", "Chongqing",
      "Tianjin", "Wuhan", "Chengdu", "Nanjing", "Xi'an",
      "Hangzhou", "Shenyang", "Harbin", "Jinan", "Qingdao"
    ],
    "Japan": [
      "Tokyo", "Yokohama", "Osaka", "Nagoya", "Sapporo",
      "Kobe", "Kyoto", "Fukuoka", "Kawasaki", "Saitama",
      "Hiroshima", "Sendai", "Kitakyushu", "Chiba", "Sakai"
    ],
    "India": [
      "Mumbai", "Delhi", "Bangalore", "Hyderabad", "Chennai",
      "Kolkata", "Ahmedabad", "Pune", "Surat", "Jaipur",
      "Lucknow", "Kanpur", "Nagpur", "Indore", "Thane"
    ],
    "South Korea": [
      "Seoul", "Busan", "Incheon", "Daegu", "Daejeon",
      "Gwangju", "Suwon", "Ulsan", "Changwon", "Goyang"
    ],
    "Indonesia": [
      "Jakarta", "Surabaya", "Bandung", "Medan", "Bekasi",
      "Semarang", "Tangerang", "Depok", "Palembang", "Makassar"
    ],
    "Pakistan": [
      "Karachi", "Lahore", "Faisalabad", "Rawalpindi", "Multan",
      "Hyderabad", "Gujranwala", "Peshawar", "Quetta", "Islamabad"
    ],
    "Philippines": [
      "Manila", "Quezon City", "Davao City", "Caloocan", "Cebu City",
      "Zamboanga City", "Taguig", "Pasig", "Cagayan de Oro", "Parañaque"
    ],
    "Vietnam": [
      "Ho Chi Minh City", "Hanoi", "Hai Phong", "Da Nang", "Can Tho",
      "Bien Hoa", "Hue", "Nha Trang", "Buon Ma Thuot", "Vinh"
    ],
    "Thailand": [
      "Bangkok", "Nonthaburi", "Nakhon Ratchasima", "Chiang Mai", "Hat Yai",
      "Udon Thani", "Pak Kret", "Surat Thani", "Pattaya", "Khon Kaen"
    ],
    "Malaysia": [
      "Kuala Lumpur", "Johor Bahru", "Ipoh", "Shah Alam", "Petaling Jaya",
      "Kuching", "Kota Kinabalu", "Seremban", "Subang Jaya", "Melaka City"
    ],
    "Singapore": ["Singapore"],
    "Hong Kong": ["Hong Kong"],
    "Taiwan": [
      "Taipei", "Kaohsiung", "Taichung", "Tainan", "New Taipei",
      "Taoyuan", "Hsinchu", "Keelung", "Chiayi", "Changhua"
    ],
    "United Arab Emirates": [
      "Dubai", "Abu Dhabi", "Sharjah", "Al Ain", "Ajman",
      "Ras Al Khaimah", "Fujairah", "Umm Al Quwain"
    ],
    "Saudi Arabia": [
      "Riyadh", "Jeddah", "Mecca", "Medina", "Dammam",
      "Taif", "Tabuk", "Buraidah", "Khamis Mushait", "Abha"
    ],
    "Israel": [
      "Jerusalem", "Tel Aviv", "Haifa", "Rishon LeZion", "Petah Tikva",
      "Ashdod", "Netanya", "Beer Sheva", "Holon", "Bnei Brak"
    ],
    "Turkey": [
      "Istanbul", "Ankara", "Izmir", "Bursa", "Adana",
      "Gaziantep", "Konya", "Antalya", "Kayseri", "Mersin"
    ]
  },
  "Africa": {
    "Nigeria": [
      "Lagos", "Kano", "Ibadan", "Kaduna", "Port Harcourt",
      "Benin City", "Maiduguri", "Zaria", "Aba", "Jos"
    ],
    "Egypt": [
      "Cairo", "Alexandria", "Giza", "Shubra El-Kheima", "Port Said",
      "Suez", "Luxor", "Aswan", "Mansoura", "Tanta"
    ],
    "South Africa": [
      "Johannesburg", "Cape Town", "Durban", "Pretoria", "Port Elizabeth",
      "Bloemfontein", "Nelspruit", "Kimberley", "Polokwane", "Rustenburg"
    ],
    "Kenya": [
      "Nairobi", "Mombasa", "Kisumu", "Nakuru", "Eldoret",
      "Nyeri", "Thika", "Malindi", "Kitale", "Garissa"
    ],
    "Morocco": [
      "Casablanca", "Rabat", "Fez", "Marrakesh", "Tangier",
      "Agadir", "Meknes", "Oujda", "Kenitra", "Tetouan"
    ],
    "Ghana": [
      "Accra", "Kumasi", "Tamale", "Sekondi-Takoradi", "Ashaiman",
      "Sunyani", "Cape Coast", "Obuasi", "Teshie", "Tema"
    ],
    "Ethiopia": [
      "Addis Ababa", "Dire Dawa", "Mek'ele", "Gondar", "Bahir Dar",
      "Dessie", "Jimma", "Jijiga", "Shashamane", "Harar"
    ],
    "Algeria": [
      "Algiers", "Oran", "Constantine", "Annaba", "Blida",
      "Batna", "Djelfa", "Sétif", "Sidi Bel Abbès", "Biskra"
    ],
    "Tanzania": [
      "Dar es Salaam", "Mwanza", "Arusha", "Dodoma", "Mbeya",
      "Morogoro", "Tanga", "Kahama", "Tabora", "Zanzibar City"
    ],
    "Tunisia": [
      "Tunis", "Sfax", "Sousse", "Ettadhamen", "Kairouan",
      "Gabès", "Bizerte", "Aryanah", "Gafsa", "Monastir"
    ]
  },
  "South America": {
    "Brazil": [
      "São Paulo", "Rio de Janeiro", "Brasília", "Salvador", "Fortaleza",
      "Belo Horizonte", "Manaus", "Curitiba", "Recife", "Porto Alegre",
      "Belém", "Goiânia", "Guarulhos", "Campinas", "São Luís"
    ],
    "Argentina": [
      "Buenos Aires", "Córdoba", "Rosario", "Mendoza", "Tucumán",
      "La Plata", "Mar del Plata", "Salta", "Santa Fe", "San Juan"
    ],
    "Colombia": [
      "Bogotá", "Medellín", "Cali", "Barranquilla", "Cartagena",
      "Cúcuta", "Bucaramanga", "Pereira", "Santa Marta", "Ibagué"
    ],
    "Peru": [
      "Lima", "Arequipa", "Trujillo", "Chiclayo", "Piura",
      "Cusco", "Chimbote", "Huancayo", "Tacna", "Ica"
    ],
    "Venezuela": [
      "Caracas", "Maracaibo", "Valencia", "Barquisimeto", "Maracay",
      "Ciudad Guayana", "Barcelona", "Maturín", "Petare", "San Cristóbal"
    ],
    "Chile": [
      "Santiago", "Valparaíso", "Concepción", "La Serena", "Antofagasta",
      "Temuco", "Rancagua", "Talca", "Arica", "Chillán"
    ],
    "Ecuador": [
      "Guayaquil", "Quito", "Cuenca", "Santo Domingo", "Machala",
      "Durán", "Manta", "Portoviejo", "Loja", "Ambato"
    ],
    "Bolivia": [
      "Santa Cruz de la Sierra", "La Paz", "Cochabamba", "El Alto", "Oruro",
      "Sucre", "Tarija", "Potosí", "Sacaba", "Montero"
    ],
    "Paraguay": [
      "Asunción", "Ciudad del Este", "San Lorenzo", "Luque", "Capiatá",
      "Lambaré", "Fernando de la Mora", "Limpio", "Ñemby", "Encarnación"
    ],
    "Uruguay": [
      "Montevideo", "Salto", "Ciudad de la Costa", "Paysandú", "Las Piedras",
      "Rivera", "Maldonado", "Tacuarembó", "Melo", "Mercedes"
    ]
  },
  "Oceania": {
    "Australia": [
      "Sydney, NSW", "Melbourne, VIC", "Brisbane, QLD", "Perth, WA", "Adelaide, SA",
      "Gold Coast, QLD", "Canberra, ACT", "Newcastle, NSW", "Wollongong, NSW", "Hobart, TAS",
      "Geelong, VIC", "Townsville, QLD", "Cairns, QLD", "Darwin, NT", "Toowoomba, QLD"
    ],
    "New Zealand": [
      "Auckland", "Wellington", "Christchurch", "Hamilton", "Tauranga",
      "Napier-Hastings", "Dunedin", "Palmerston North", "Nelson", "Rotorua"
    ],
    "Fiji": [
      "Suva", "Lautoka", "Nadi", "Labasa", "Levuka",
      "Sigatoka", "Savusavu", "Ba", "Tavua", "Navua"
    ],
    "Papua New Guinea": [
      "Port Moresby", "Lae", "Arawa", "Mount Hagen", "Popondetta",
      "Madang", "Kokopo", "Mendi", "Kimbe", "Goroka"
    ]
  }
};

export default function LocationSelector({ 
  visible, 
  onClose, 
  onSelect, 
  selectedLocation = '' 
}: LocationSelectorProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedContinent, setSelectedContinent] = useState<string | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [customLocation, setCustomLocation] = useState('');
  
  // Reset selections when modal is opened/closed
  useEffect(() => {
    if (!visible) {
      setSelectedContinent(null);
      setSelectedCountry(null);
      setSearchQuery('');
    }
  }, [visible]);
  
  // Get all continents
  const continents = Object.keys(LOCATIONS);
  
  // Get countries for selected continent
  const countries = selectedContinent ? Object.keys(LOCATIONS[selectedContinent as keyof typeof LOCATIONS]) : [];
  
  // Get cities for selected country
  const cities = useMemo(() => {
    if (selectedContinent && selectedCountry) {
      return LOCATIONS[selectedContinent as keyof typeof LOCATIONS][selectedCountry] || [];
    }
    return [];
  }, [selectedContinent, selectedCountry]);
  
  // Filter locations based on search query
  const filteredLocations = useMemo(() => {
    if (!searchQuery.trim()) return [];
    
    const results: string[] = [];
    
    // Search through all locations
    Object.keys(LOCATIONS).forEach(continent => {
      Object.keys(LOCATIONS[continent as keyof typeof LOCATIONS]).forEach(country => {
        const citiesInCountry = LOCATIONS[continent as keyof typeof LOCATIONS][country];
        
        // Add cities that match the search query
        citiesInCountry.forEach((city: string) => {
          const fullLocation = `${city}, ${country}`;
          if (fullLocation.toLowerCase().includes(searchQuery.toLowerCase())) {
            results.push(fullLocation);
          }
        });
        
        // Add country if it matches the search query
        if (country.toLowerCase().includes(searchQuery.toLowerCase())) {
          results.push(country);
        }
      });
      
      // Add continent if it matches the search query
      if (continent.toLowerCase().includes(searchQuery.toLowerCase())) {
        results.push(continent);
      }
    });
    
    return results.slice(0, 50); // Limit to 50 results for performance
  }, [searchQuery]);
  
  const handleSelectLocation = (location: string) => {
    onSelect(location);
    onClose();
  };
  
  const handleSelectContinent = (continent: string) => {
    setSelectedContinent(continent);
    setSelectedCountry(null);
  };
  
  const handleSelectCountry = (country: string) => {
    setSelectedCountry(country);
  };
  
  const handleBackToContinent = () => {
    setSelectedCountry(null);
  };
  
  const handleBackToCountry = () => {
    setSelectedCountry(null);
  };
  
  const handleAddCustomLocation = () => {
    if (customLocation.trim()) {
      onSelect(customLocation.trim());
      onClose();
    }
  };

  // Render content based on navigation state
  const renderContent = () => {
    // If searching, show search results
    if (searchQuery.trim()) {
      return (
        <ScrollView style={styles.locationsContainer} showsVerticalScrollIndicator={false}>
          {filteredLocations.length > 0 ? (
            filteredLocations.map((location) => (
              <TouchableOpacity
                key={location}
                style={styles.locationItem}
                onPress={() => handleSelectLocation(location)}
              >
                <View style={styles.locationInfo}>
                  <MapPin size={16} color="#6B7280" />
                  <Text style={styles.locationText}>{location}</Text>
                </View>
                <ChevronRight size={16} color="#9CA3AF" />
              </TouchableOpacity>
            ))
          ) : (
            <View style={styles.noResults}>
              <Text style={styles.noResultsText}>No locations found</Text>
              <Text style={styles.noResultsSubtext}>
                Try a different search term or add a custom location
              </Text>
              
              <View style={styles.customLocationContainer}>
                <TextInput
                  style={styles.customLocationInput}
                  placeholder="Enter your location"
                  placeholderTextColor="#9CA3AF"
                  value={customLocation}
                  onChangeText={setCustomLocation}
                />
                <TouchableOpacity 
                  style={[
                    styles.customLocationButton,
                    !customLocation.trim() && styles.customLocationButtonDisabled
                  ]}
                  onPress={handleAddCustomLocation}
                  disabled={!customLocation.trim()}
                >
                  <Text style={styles.customLocationButtonText}>Add</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      );
    }
    
    // If a country is selected, show cities
    if (selectedContinent && selectedCountry) {
      return (
        <ScrollView style={styles.locationsContainer} showsVerticalScrollIndicator={false}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={handleBackToContinent}
          >
            <Text style={styles.backButtonText}>← Back to {selectedContinent} countries</Text>
          </TouchableOpacity>
          
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{selectedCountry}</Text>
          </View>
          
          {cities.map((city) => (
            <TouchableOpacity
              key={city}
              style={styles.locationItem}
              onPress={() => handleSelectLocation(`${city}, ${selectedCountry}`)}
            >
              <View style={styles.locationInfo}>
                <MapPin size={16} color="#6B7280" />
                <Text style={styles.locationText}>{city}</Text>
              </View>
              <ChevronRight size={16} color="#9CA3AF" />
            </TouchableOpacity>
          ))}
          
          <View style={styles.customLocationContainer}>
            <TextInput
              style={styles.customLocationInput}
              placeholder={`Enter another location in ${selectedCountry}`}
              placeholderTextColor="#9CA3AF"
              value={customLocation}
              onChangeText={setCustomLocation}
            />
            <TouchableOpacity 
              style={[
                styles.customLocationButton,
                !customLocation.trim() && styles.customLocationButtonDisabled
              ]}
              onPress={() => handleSelectLocation(`${customLocation.trim()}, ${selectedCountry}`)}
              disabled={!customLocation.trim()}
            >
              <Text style={styles.customLocationButtonText}>Add</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      );
    }
    
    // If a continent is selected, show countries
    if (selectedContinent) {
      return (
        <ScrollView style={styles.locationsContainer} showsVerticalScrollIndicator={false}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => setSelectedContinent(null)}
          >
            <Text style={styles.backButtonText}>← Back to continents</Text>
          </TouchableOpacity>
          
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{selectedContinent}</Text>
          </View>
          
          {countries.map((country) => (
            <TouchableOpacity
              key={country}
              style={styles.locationItem}
              onPress={() => handleSelectCountry(country)}
            >
              <View style={styles.countryLocationInfo}>
                <Text style={styles.locationText}>{country}</Text>
                <Text style={styles.locationSubtext}>Tap to browse cities in {country}</Text>
              </View>
              <View style={styles.locationActions}>
                <TouchableOpacity
                  style={styles.selectCountryButton}
                  onPress={() => handleSelectLocation(country)}
                >
                  <Text style={styles.selectCountryButtonText}>Select</Text>
                </TouchableOpacity>
                <ChevronRight size={16} color="#9CA3AF" />
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      );
    }
    
    // Default: show continents
    return (
      <ScrollView style={styles.locationsContainer} showsVerticalScrollIndicator={false}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Select a Region</Text>
        </View>
        
        {continents.map((continent) => (
          <TouchableOpacity
            key={continent}
            style={styles.locationItem}
            onPress={() => handleSelectContinent(continent)}
          >
            <View style={styles.locationInfo}>
              <Globe size={16} color="#6B7280" />
              <Text style={styles.locationText}>{continent}</Text>
            </View>
            <ChevronRight size={16} color="#9CA3AF" />
          </TouchableOpacity>
        ))}
        
        <View style={styles.customLocationContainer}>
          <TextInput
            style={styles.customLocationInput}
            placeholder="Enter a custom location"
            placeholderTextColor="#9CA3AF"
            value={customLocation}
            onChangeText={setCustomLocation}
          />
          <TouchableOpacity 
            style={[
              styles.customLocationButton,
              !customLocation.trim() && styles.customLocationButtonDisabled
            ]}
            onPress={() => handleSelectLocation(customLocation.trim())}
            disabled={!customLocation.trim()}
          >
            <Text style={styles.customLocationButtonText}>Add</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="formSheet"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <View style={styles.headerLeft}>
              <View style={styles.iconContainer}>
                <MapPin size={24} color="#3B82F6" />
              </View>
              <View>
                <Text style={styles.headerTitle}>Select Location</Text>
                <Text style={styles.headerSubtitle}>
                  Choose your location from around the world
                </Text>
              </View>
            </View>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <X size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Search */}
        <View style={styles.searchContainer}>
          <View style={styles.searchWrapper}>
            <Search size={20} color="#6B7280" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search cities, countries, or regions..."
              placeholderTextColor="#9CA3AF"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <X size={18} color="#9CA3AF" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Location Content */}
        <View style={styles.contentContainer}>
          {renderContent()}
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <TouchableOpacity style={styles.doneButton} onPress={onClose}>
            <Text style={styles.doneButtonText}>
              Done
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const { height } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    paddingTop: 60,
    paddingBottom: 16,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'Inter-SemiBold',
    color: '#111827',
  },
  headerSubtitle: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    marginTop: 2,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F9FAFB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 14,
    fontSize: 16,
    fontFamily: 'Inter-Regular',
    color: '#111827',
  },
  locationsContainer: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  sectionHeader: {
    backgroundColor: '#E5E7EB',
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    textTransform: 'uppercase',
  },
  locationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    minHeight: 64,
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  countryLocationInfo: {
    flex: 1,
    paddingRight: 12,
  },
  locationText: {
    fontSize: 18,
    fontFamily: 'Inter-Regular',
    color: '#374151',
    marginBottom: 4,
  },
  locationSubtext: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#9CA3AF',
  },
  locationActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectCountryButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  selectCountryButtonText: {
    fontSize: 12,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  browseCitiesButton: {
    padding: 4,
  },
  backButton: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  backButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    color: '#3B82F6',
  },
  noResults: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  noResultsText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#374151',
    marginBottom: 8,
  },
  noResultsSubtext: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  customLocationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  customLocationInput: {
    flex: 1,
    height: 44,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    color: '#111827',
    marginRight: 8,
  },
  customLocationButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
  },
  customLocationButtonDisabled: {
    backgroundColor: '#9CA3AF',
  },
  customLocationButtonText: {
    fontSize: 14,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  footer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  doneButton: {
    backgroundColor: '#3B82F6',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  doneButtonText: {
    fontSize: 16,
    fontFamily: 'Inter-SemiBold',
    color: '#FFFFFF',
  },
  contentContainer: {
    flex: 1,
  },
});