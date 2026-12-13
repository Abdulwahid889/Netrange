// Plain-language definitions. Keys are lowercase; lessons link to them with [[term]].

export interface Term {
  term: string;
  def: string;
  lesson?: string;
}

export const GLOSSARY: Record<string, Term> = {
  network: { term: "Network", def: "Two or more devices connected so they can send each other data.", lesson: "what-is-a-network" },
  node: { term: "Node", def: "Any device on a network: a laptop, a server, a router, a printer.", lesson: "what-is-a-network" },
  link: { term: "Link", def: "The connection between two nodes: a cable, a Wi-Fi signal, a fiber line.", lesson: "what-is-a-network" },
  packet: { term: "Packet", def: "A small chunk of data sent across a network, with addressing information attached so it can find its way.", lesson: "what-is-a-network" },
  protocol: { term: "Protocol", def: "An agreed set of rules for how two devices talk, like a shared language. IP, TCP, DNS and HTTP are all protocols.", lesson: "what-is-a-network" },
  lan: { term: "LAN (Local Area Network)", def: "A network in one place, like an office or a home. Devices on a LAN can reach each other directly.", lesson: "what-is-a-network" },
  internet: { term: "Internet", def: "A global network of networks. Your LAN joins it through a router and an internet provider.", lesson: "what-is-a-network" },
  router: { term: "Router", def: "A device that connects different networks and forwards packets toward their destination, one hop at a time.", lesson: "what-is-a-network" },
  switch: { term: "Switch", def: "A device that connects machines inside the same LAN and passes packets between them without routing.", lesson: "ip-addresses" },
  server: { term: "Server", def: "A computer that offers a service to others, such as a website, DNS answers or file storage.", lesson: "what-is-a-network" },
  client: { term: "Client", def: "The device that starts a conversation by asking a server for something, like your browser asking for a page.", lesson: "what-is-a-network" },
  "ip address": { term: "IP address", def: "A number that identifies a device on a network, like a postal address for packets. IPv4 addresses look like 10.0.1.10.", lesson: "ip-addresses" },
  ipv4: { term: "IPv4", def: "Version 4 of the Internet Protocol. Addresses are four numbers from 0 to 255 separated by dots, about 4.3 billion in total.", lesson: "ip-addresses" },
  "private address": { term: "Private address", def: "An IP address reserved for internal networks (10.x.x.x, 172.16-31.x.x, 192.168.x.x). It can't be reached directly from the internet.", lesson: "ip-addresses" },
  "public address": { term: "Public address", def: "An IP address that is reachable from anywhere on the internet.", lesson: "ip-addresses" },
  subnet: { term: "Subnet", def: "A group of IP addresses that share the same network part, like all the houses on one street.", lesson: "ip-addresses" },
  cidr: { term: "CIDR / prefix length", def: "The '/24' after an address. It says how many of the 32 bits are the network part. /24 means the first three numbers name the network.", lesson: "ip-addresses" },
  "default gateway": { term: "Default gateway", def: "The router a device sends packets to when the destination isn't on its own subnet.", lesson: "ip-addresses" },
  header: { term: "Header", def: "The labels at the front of a packet: addresses, ports, flags and other information protocols need. Like the writing on an envelope.", lesson: "packets-and-layers" },
  payload: { term: "Payload", def: "The actual data a packet carries, after the headers. Like the letter inside the envelope.", lesson: "packets-and-layers" },
  encapsulation: { term: "Encapsulation", def: "Wrapping data inside headers layer by layer, like putting an envelope inside a bigger envelope.", lesson: "packets-and-layers" },
  layer: { term: "Layer", def: "One level of the networking stack, each with its own job: application, transport, internet, link.", lesson: "packets-and-layers" },
  icmp: { term: "ICMP", def: "Internet Control Message Protocol. Used for network diagnostics and error messages, like ping and 'time exceeded'.", lesson: "packets-and-layers" },
  ping: { term: "Ping", def: "A tool that sends an ICMP echo request and times how long the echo reply takes to come back.", lesson: "what-is-a-network" },
  tcp: { term: "TCP", def: "Transmission Control Protocol. Sets up a connection and makes sure data arrives complete and in order, resending anything lost.", lesson: "packets-and-layers" },
  udp: { term: "UDP", def: "User Datagram Protocol. Sends packets with no connection and no delivery guarantee. Fast and simple; DNS uses it.", lesson: "packets-and-layers" },
  dns: { term: "DNS", def: "Domain Name System. Translates names like news.example into IP addresses, like a phone book for the network.", lesson: "packets-and-layers" },
  http: { term: "HTTP", def: "Hypertext Transfer Protocol. How browsers ask web servers for pages and how servers answer.", lesson: "packets-and-layers" },
  latency: { term: "Latency", def: "How long it takes a packet to travel from one point to another. Measured in milliseconds.", lesson: "latency-bandwidth-loss" },
  rtt: { term: "RTT (round-trip time)", def: "The time for a message to go to a destination and the reply to come back. Ping measures it.", lesson: "latency-bandwidth-loss" },
  bandwidth: { term: "Bandwidth", def: "How much data a link can carry per second, e.g. 100 Mbps. The width of the pipe, not its length.", lesson: "latency-bandwidth-loss" },
  "packet loss": { term: "Packet loss", def: "Packets that never arrive, because of a bad link, interference, or an overloaded device.", lesson: "latency-bandwidth-loss" },
  "propagation delay": { term: "Propagation delay", def: "The time a signal takes to physically travel the length of a link.", lesson: "latency-bandwidth-loss" },
  "serialization delay": { term: "Serialization delay", def: "The time it takes to push all of a packet's bits onto the wire. Bigger packets and slower links mean more delay.", lesson: "latency-bandwidth-loss" },
  queueing: { term: "Queueing delay", def: "Time a packet spends waiting behind other packets before it can be sent.", lesson: "latency-bandwidth-loss" },
  hop: { term: "Hop", def: "One step of a packet's journey, from one router to the next.", lesson: "routing-and-ttl" },
  ttl: { term: "TTL (time to live)", def: "A counter in every IP packet. Each router lowers it by one; at zero the packet is thrown away, so lost packets can't loop forever.", lesson: "routing-and-ttl" },
  traceroute: { term: "Traceroute", def: "A tool that maps the routers on a path by sending packets with TTL 1, 2, 3... and seeing which router answers each time.", lesson: "routing-and-ttl" },
  "routing table": { term: "Routing table", def: "A router's list of 'to reach this network, send packets this way'.", lesson: "routing-and-ttl" },
  port: { term: "Port", def: "A number from 0 to 65535 that identifies which program on a machine should receive the data. If the IP is the building, the port is the door.", lesson: "ports-and-services" },
  "well-known port": { term: "Well-known port", def: "A standard port number for a service: 22 for SSH, 53 for DNS, 80 for HTTP, 443 for HTTPS.", lesson: "ports-and-services" },
  "ephemeral port": { term: "Ephemeral port", def: "A temporary high-numbered port a client picks for its side of a connection.", lesson: "ports-and-services" },
  socket: { term: "Socket", def: "One end of a connection: an IP address plus a port, e.g. 172.16.0.20:80.", lesson: "ports-and-services" },
  firewall: { term: "Firewall", def: "A device or program that allows or blocks traffic based on rules, like a security guard checking every packet.", lesson: "ports-and-services" },
  ssh: { term: "SSH", def: "Secure Shell. A protocol for logging into and controlling a remote machine. Uses port 22.", lesson: "ports-and-services" },
  syn: { term: "SYN", def: "The first packet of a TCP connection: 'I'd like to connect'. The server answers SYN-ACK, the client answers ACK.", lesson: "ports-and-services" },
  rst: { term: "RST", def: "A TCP reset. A machine sends it to say 'nothing is listening on that port' or to abort a connection.", lesson: "ports-and-services" },
  handshake: { term: "TCP handshake", def: "The three packets that open a TCP connection: SYN, SYN-ACK, ACK.", lesson: "page-load-journey" },
  fin: { term: "FIN", def: "The TCP flag that politely closes a connection: 'I'm done sending'.", lesson: "page-load-journey" },
};

export function glossaryKey(text: string): string {
  return text.trim().toLowerCase();
}
