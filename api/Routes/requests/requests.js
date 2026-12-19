const express= require("express")
const withdrawalModel = require("../../models/withdrawalModel.js");
const createCustomError = require("../../createCustomError.js");
const userModel = require("../../models/userModel.js");
const {verify}=require("../../Routes/user/verify")
const investmentModel = require("../../models/investmentModel");


// withdraw logic starts
const  withdraw=  async(req,res,next)=>{
  try{
  const {amount,walletId, deduct_from}= req.body
  console.log({deduct_from})
  const walletMapping= {
    earnings:"totalEarnings",
    referral_bonus:"referralBonus",
    spot_balance:"balance"
   }
  const walletToDebit= walletMapping[deduct_from]
const walletBalance= await userModel.findById(req.user.id).select(walletToDebit);
console.log({walletBalance});
if(walletBalance[walletToDebit]<amount){
  return res.status(403).json({success:false, result:"insufficient funds"})
}

    const user= req.user 
const userId= user.id
const newTransaction= await withdrawalModel.create({...req.body,userId}) 

const  newUserDetails=await userModel.findByIdAndUpdate(userId,{$inc:{[walletToDebit]:(-1*amount)},$set:{pendingWithdrawal:amount,lastWithdrawal:amount}})
 return res.status(200).json({success:true,result:newTransaction})
}
catch(err){
    console.log(err.message)
    next(createCustomError(err.message))
}

    

}
// withdraw ends here


//  invest logic goes here

const invest = async (req, res, next) => {
   try {
     const userId = req.user.id;
  console.log(userId)
  console.log("hello")
     const amount=Number(req.body.amount)
     const planLimits = {
       starter: { min: 50, max: 499 },
       standard: { min: 500, max: 4999 },
       premium: { min: 5000, max: 39999 },
       ultimate: { min: 40000, max: 99999 },
       corporate: { min: 100000 },
     };
     const limits = Object.prototype.hasOwnProperty.call(planLimits, req.body.plan)
       ? planLimits[req.body.plan]
       : null;
     if (
       !limits ||
       !Number.isFinite(amount) ||
       amount < limits.min ||
       (limits.max !== undefined && amount > limits.max)
     ) {
       return res.status(400).json({
         success: false,
         result: limits
           ? `${req.body.plan} investments must be at least ${limits.min}${limits.max === undefined ? "" : ` and at most ${limits.max}`} USD`
           : "Invalid investment plan",
       });
     }
     const wallet=req.body.wallet;
  const  walletMapping= {
     spot_balance:"balance",
     earnings:"totalEarnings",
     referral_bonus:"referralBonus"
  }
  const deductFrom= walletMapping[wallet]
  if (!deductFrom) {
    return res.status(400).json({ success: false, result: "Invalid wallet" });
  }
  console.log({deductFrom, amount})
  const thisUser= await userModel.findById(userId)
  if(!thisUser){
    return res.status(404).json({success:false, result:"Issuer not found"})
  }

    const newInvestment = await investmentModel.create({ userId, ...req.body });
    const updatedUser = await userModel.findOneAndUpdate(
      { _id: userId, [deductFrom]: { $gte: amount } },
      {
    $addToSet:{
      investments:newInvestment._id
    },
    $inc:{
      [deductFrom]:(Number(amount) * -1)

    }
      },
      { new: true }
    );
    if (!updatedUser) {
      await investmentModel.findByIdAndDelete(newInvestment._id);
      return res.status(403).json({success:false, result:"insufficient funds"});
    }
    res.status(200).json({ success: true, result: newInvestment });
  } catch (err) {
    console.log(err.message)
    next(createCustomError(err.message));
  }
};
//  invest logic goes here
// get Investment to re-invest

const getInvestment=async(req, res,next)=>{
  const {id}= req.params
  try{
    const   thisInvestment= await  investmentModel.findById(id)
    if(!thisInvestment){
      return res.status(404).json({success:false, result:"Investment not found"})
    }
    else{
      return res.status(200).json({success:true, result:thisInvestment})
    }
  }catch(err){
    return res.status(500).json({success:false,result:err.message})
  }

}






module.exports= {withdraw, invest, getInvestment}