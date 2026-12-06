import { FcGoogle } from "react-icons/fc";
import utpLogo from "../assets/OIP.jpeg";
import oracleLogo from "../assets/oci_ai_1.png";
import ibmLogo from "../assets/ibm_cert.png";
import ciscoLogo from "../assets/intro_CISCO.png";
import type { Certification, Degree } from "./types";

export const degree: Degree = {
	level: { en: "Undergraduate", es: "Pregrado" },
	title: { en: "Systems & Computer Engineering", es: "Ingeniería de Sistemas e Informática" },
	school: "Universidad Tecnológica del Perú",
	location: "Lima, Perú",
	period: "2019 – 2025",
	status: { en: "Bachelor's degree", es: "Bachiller" },
	summary: {
		en: "Ten semesters covering software architecture, algorithms, databases and cloud computing.",
		es: "Diez ciclos de arquitectura de software, algoritmos, bases de datos y computación en la nube.",
	},
	skills: {
		en: ["Software Engineering", "Algorithms", "Databases", "Cloud Computing"],
		es: ["Ingeniería de software", "Algoritmos", "Bases de datos", "Cloud computing"],
	},
	logo: utpLogo,
	url: "https://www.utp.edu.pe/web/",
	urlLabel: "utp.edu.pe",
	color: "#a855f7",
};

export const certifications: Certification[] = [
	{
		name: "Google Data Analytics",
		issuer: "Google · Coursera",
		detail: { en: "Professional Certificate · 8 courses", es: "Certificado profesional · 8 cursos" },
		icon: FcGoogle,
		color: "#34a853",
		skills: ["SQL", "Spreadsheets", "Tableau", "R", "Data Visualization"],
		url: "https://coursera.org/verify/professional-cert/NB0L73B6KQ84",
	},
	{
		name: "IBM Mainframe Developer",
		issuer: "IBM & LearnQuest · Coursera",
		detail: { en: "Professional Certificate · 7 courses", es: "Certificado profesional · 7 cursos" },
		logo: ibmLogo,
		color: "#6366f1",
		skills: ["COBOL", "IBM Z", "Enterprise Computing", "SDLC", "Testing & Debugging"],
		url: "https://coursera.org/verify/professional-cert/ER0D3LXLFV5A",
	},
	{
		name: "Oracle Cloud Infrastructure Foundations Associate",
		issuer: "Oracle University",
		logo: oracleLogo,
		color: "#ef4444",
		skills: ["OCI", "Networking", "Security", "Cloud Architecture"],
		url: "https://catalog-education.oracle.com/pls/certview/sharebadge?id=8863ADAE540F09DCABC0A61AA55654831F4DD0AFAE1C21F5F888268DDD2EE879",
	},
	{
		name: "Python for Data Science & AI",
		issuer: "IBM · Coursera",
		logo: ibmLogo,
		color: "#3b82f6",
		skills: ["Python", "Pandas", "NumPy", "Jupyter"],
		url: "https://coursera.org/share/cfcc034c2208e294640bbb82ede99f6d",
	},
	{
		name: "Introduction to Data Science",
		issuer: "Cisco Networking Academy",
		logo: ciscoLogo,
		color: "#06b6d4",
		skills: ["Data Collection", "AI Basics", "Machine Learning", "Data Engineering"],
	},
];
