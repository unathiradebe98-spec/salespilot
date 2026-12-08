"use client";
import {useMemo,useState,type ReactNode} from "react";
type Lead={name:string;contact:string;kind:string;temp:string;status:string;value:number;source:string;interest:string};
const initial:Lead[]=[
{name:"Müller Hospitality Group",contact:"Nadia Jacobs",kind:"Hotel group",temp:"hot",status:"new",value:28500,source:"Website",interest:"Premium room linen"},
{name:"Summit Serviced Apartments",contact:"Sibusiso Dlamini",kind:"Property group",temp:"hot",status:"contacted",value:46200,source:"Referral",interest:"Sheets & towels"},
{name:"The Copperleaf Lodge",contact:"Mia van der Merwe",kind:"Lodge",temp:"warm",status:"quoted",value:18750,source:"Prospecting",interest:"Bath linen"},
{name:"Nala Stays",contact:"Lerato Mokoena",kind:"Short-term rentals",temp:"warm",status:"negotiation",value:12600,source:"Social media",interest:"Duvet inners"},
{name:"Azure Boutique Hotel",contact:"Daniel Smith",kind:"Hotel",temp:"cold",status:"new",value:39500,source:"Website",interest:"Full room refresh"},
{name:"BrightPath Office Supplies",contact:"Ayesha Khan",kind:"Retail",temp:"cold",status:"won",value:9800,source:"Referral",interest:"Corporate gifts"},
{name:"Bauer Guesthouse",contact:"Lwazi Ndlovu",kind:"Guesthouse",temp:"warm",status:"contacted",value:14200,source:"Website",interest:"Towels & pillowcases"},
{name:"Global Living Co.",contact:"Kabelo Molefe",kind:"Property group",temp:"hot",status:"won",value:33200,source:"Referral",interest:"Apartment linen"}];
const tasks=[{t���q�^